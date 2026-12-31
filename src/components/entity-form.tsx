"use client";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FileUp, FileCheck2, X, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { Field, Resource } from "@/src/lib/resources";
import type { Row, StaffProfile } from "@/src/lib/appwrite/types";
import { api, dataService } from "@/src/lib/appwrite/databases";
import { uploadFile } from "@/src/lib/appwrite/storage";
import { usePreferences } from "./providers";
import { Modal, Spinner } from "./ui";


export function EntityForm({
  resource,
  record,
  initialValues,
  profile,
  onClose,
  onSaved,
}: {
  resource: Resource;
  record?: Row;
  initialValues?: Record<string, string>;
  profile: StaffProfile;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = usePreferences();
  const router = useRouter();
  const [uploadedNames, setUploadedNames] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [options, setOptions] = useState<Record<string, Row[]>>({});
  const [optionError, setOptionError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const admin = ["super_admin", "department_admin"].includes(profile.role);
  const fields = useMemo<Field[]>(() => {
    if (resource.table !== "products") return resource.fields;
    return [
      ...(admin && !record ? [{ key: "shopId", type: "select" as const, table: "shops", required: true }] : []),
      ...resource.fields,
    ];
  }, [resource, record, admin]);
  const isNewStaff = resource.table === "staff_profiles" && !record;
  const schema = useMemo(() => {
    const shape: Record<string, z.ZodType<string, string>> = {};
    for (const field of fields) {
      let value = z.string();
      if (field.required) value = value.trim().min(1, t("required"));
      shape[field.key] = field.key === "email"
        ? z.email()
        : field.type === "number"
          ? value.refine(v => v === "" || (Number.isFinite(Number(v)) && (!["price", "stock"].includes(field.key) || Number(v) >= 0) && (!["stock"].includes(field.key) || Number.isInteger(Number(v)))), t("invalidForm"))
          : value;
    }
    if (isNewStaff) {
      shape.password = z.string().min(8, t("passwordMin8")).max(256, t("passwordMax"));
      shape.confirmPassword = z.string().min(1, t("required"));
    }
    return z.object(shape).refine(
      data => !isNewStaff || data.password === data.confirmPassword,
      { path: ["confirmPassword"], message: t("passwordsDoNotMatch") },
    );
  }, [fields, t, isNewStaff]);
  const defaults = Object.fromEntries(
    [
      ...fields.map((field) => {
        const val = initialValues?.[field.key] ?? record?.[field.key] ?? (field.key === "stock" ? "0" : undefined);
        return [
          field.key,
          Array.isArray(val)
            ? val.join(", ")
            : typeof val === "boolean"
              ? String(val)
              : field.type === "date" && val
                ? String(val).slice(0, 10)
                : val !== undefined && val !== null
                  ? String(val)
                  : field.type === "select"
                    ? (field.key === "role" && profile.role === "department_admin" ? "shop_owner" : field.options?.[0]) || ""
                    : field.type === "checkbox"
                      ? "true"
                      : "",
        ];
      }),
      ...(isNewStaff ? [["password", ""], ["confirmPassword", ""]] : []),
    ],
  );
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });
  const registerField = (key: string) => ({
    ...register(key),
    "aria-invalid": Boolean(errors[key]),
    "aria-describedby": errors[key] ? `error-${key}` : undefined,
  });
  const values = useWatch({ control });
  const productShopId = resource.table === "products" ? String(record?.shopId || (admin ? values.shopId || "" : profile.shopId || "")) : "";

  useEffect(() => {
    if (resource.table !== "staff_profiles" || !record) return;
    let active = true;
    dataService.list("officer_assignments", `parent=${record.$id}`).then(result => {
      if (active) setValue("responsibilities", String(result.rows[0]?.responsibilities || ""));
    }).catch(error => { if (active) setOptionError(error.message); });
    return () => { active = false; };
  }, [resource.table, record, setValue]);
  useEffect(() => {
    let active = true;
    Promise.all(
      fields
        .filter((f) => f.table)
        .map(async (field) => {
          let result = await dataService.list(field.table!);
          const rows = [...result.rows];
          let page = 2;
          while (rows.length < result.total) {
            result = await dataService.list(field.table!, `page=${page++}`);
            if (!result.rows.length) break;
            rows.push(...result.rows);
          }
          return [field.key, rows] as const;
        }),
    )
      .then((entries) => {
        if (active) setOptions(Object.fromEntries(entries));
      })
      .catch((e) => {
        if (active) setOptionError(e.message);
      });
    return () => {
      active = false;
    };
  }, [fields]);
  // Relation options arrive after mount; reapply the registered value to the select.
  useEffect(() => {
    for (const field of fields) {
      if (!field.table || !options[field.key]) continue;
      const value = getValues(field.key);
      if (value) setValue(field.key, value);
    }
  }, [fields, options, getValues, setValue]);
  async function handleUpload(field: Field, fileList: FileList | null) {
    if (!fileList?.length) return;
    const allowedExtensions = (field.accept || "")
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter((value) => value.startsWith("."));
    if (
      allowedExtensions.length > 0 &&
      Array.from(fileList).some(
        (file) => !allowedExtensions.some((ext) => file.name.toLowerCase().endsWith(ext)),
      )
    ) {
      setSubmitError(t(allowedExtensions.includes(".xlsx") ? "excelRequired" : "invalidFileType"));
      return;
    }
    setSubmitError("");
    setUploading(true);
    try {
      const ids = [];
      for (const file of Array.from(fileList)) {
        const result = await uploadFile(file, field.kind!);
        ids.push(result.id);
        setUploadedNames(previous => ({ ...previous, [result.id]: file.name }));
      }
      const prior = field.multiple
        ? getValues(field.key)
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
      setValue(field.key, [...prior, ...ids].join(", "), {
        shouldValidate: true,
        shouldDirty: true,
      });
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : t("loadError"));
      toast.error(e instanceof Error ? e.message : t("loadError"));
    } finally {
      setUploading(false);
    }
  }
  async function submit(values: Record<string, string>) {
    setSubmitError("");
    try {
      const data: Record<string, unknown> = resource.category ? { category: resource.category } : {};
      for (const field of fields) {
        const raw = values[field.key]?.trim() || "";
        if (!raw && !field.required && !(record && resource.table === "staff_profiles")) {
          if (record && resource.table === "products") {
            if (field.type === "file" && field.multiple) data[field.key] = [];
            else if (["description", "category"].includes(field.key)) data[field.key] = "";
            else if (["categoryId"].includes(field.key)) data[field.key] = null;
          }
          continue;
        }
        if (record && resource.table === "products" && field.key === "stock" && Number(raw) === Number(record.stock)) continue;
        if (record && resource.table === "staff_profiles" && field.key === "role" && profile.role !== "super_admin") continue;
        data[field.key] =
          field.type === "number"
            ? Number(raw)
            : field.type === "checkbox"
              ? raw === "true"
              : field.type === "multi" ||
                  (field.type === "file" && field.multiple)
                ? raw
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                : field.type === "date"
                  ? new Date(`${raw}T00:00:00.000Z`).toISOString()
                  : raw;
      }
      if (record && resource.table === "products" && "stock" in data) data.expectedStock = Number(record.stock);
      if (resource.table === "products") {
        const categoryName = String(data.category || "").trim();
        const existing = (options.categoryId || []).find(row =>
          row.shopId === productShopId && String(row.name).trim().toLocaleLowerCase() === categoryName.toLocaleLowerCase(),
        );
        data.categoryId = existing?.$id || null;
      }
      if (
        resource.table === "knowledge_documents" &&
        !data.fileId
      ) {
        setSubmitError(t("excelUploadHint"));
        toast.error(t("excelUploadHint"));
        return;
      }
      if (resource.table === "staff_profiles") {
        if (
          !record &&
          profile.role !== "super_admin" &&
          !["agriculture_officer", "shop_owner"].includes(String(data.role))
        )
          throw new Error(t("readOnly"));
        if (!record) data.password = values.password;
        await api(record ? `/staff/${record.$id}` : "/staff", {
          method: record ? "PATCH" : "POST",
          body: JSON.stringify(data),
        });
        toast.success(t(record ? "saved" : "staffCreated"));
      } else {
        if (record) await dataService.update(resource.table, record.$id, data);
        else await dataService.create(resource.table, data);
        toast.success(t("saved"));
      }
      router.refresh();
      onSaved();
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : t("loadError"));
      toast.error(e instanceof Error ? e.message : t("loadError"));
    }
  }
  return (
    <Modal
      title={`${t(record ? "edit" : "add")} · ${t(resource.title)}`}
      onClose={onClose}
      wide
      className="record-modal entity-modal"
      busy={isSubmitting || uploading}
    >
        <div className="premium-modal-body">
          <form id="entity-form" onSubmit={handleSubmit(submit)} noValidate>
            {resource.table === "products" ? (
              <p className="notice info-notice">{t("productStockHint")}</p>
            ) : null}
            {resource.table === "knowledge_documents" ? (
              <p className="notice info-notice">
                <span>
                  {t("excelUploadHint")}{" "}
                  <a
                    className="text-link"
                    href="/samples/knowledge-upload-sample.xlsx"
                    download
                  >
                    {t("downloadSampleExcel")}
                  </a>
                </span>
              </p>
            ) : null}
            {optionError ? (
              <p className="field-error" role="alert">{optionError}</p>
            ) : null}
            <fieldset className="premium-action-grid entity-fields" disabled={isSubmitting || uploading}>
              {fields.filter(field => resource.table !== "products" || field.key !== "categoryId").map((field) => (
                <div key={field.key} className={`form-field ${(["textarea", "file"].includes(field.type || "text") || field.key === "townships") ? "field-full" : ""}`}>
                  <label className="card-label" htmlFor={`field-${field.key}`}>
                    {t(field.key)}
                    {field.required ? <span className="required-star">*</span> : null}
                  </label>
                  {resource.table === "products" && field.key === "category" ? (
                    <>
                      <input
                        id="field-category"
                        list="product-category-options"
                        {...registerField("category")}
                        className="premium-input"
                      />
                      <datalist id="product-category-options">
                        {[...new Set((options.categoryId || [])
                          .filter(row => row.shopId === productShopId)
                          .map(row => String(row.name)))].map(name => (
                            <option key={name} value={name} />
                          ))}
                      </datalist>
                    </>
                  ) : field.type === "textarea" ? (
                    <textarea
                      id={`field-${field.key}`}
                      rows={field.key === "content" ? 8 : 3}
                      {...registerField(field.key)}
                      className="premium-input"
                    />
                  ) : field.type === "select" ? (
                    <select id={`field-${field.key}`} {...registerField(field.key)} onChange={event => {
                      void registerField(field.key).onChange(event);
                      if (field.key === "shopId") setValue("categoryId", "", { shouldDirty: true });
                    }} disabled={field.key === "role" && !!record && profile.role !== "super_admin"} className="premium-input">
                      <option value="">{field.key === "shopId" ? t("chooseShop") : field.required ? "—" : t("optional")}</option>
                      {field.table
                        ? (options[field.key] || []).filter(row => (field.key !== "categoryId" || row.shopId === productShopId) && (field.key !== "shopId" || row.status === "verified")).map((row) => (
                            <option value={row.$id} key={row.$id}>
                              {String(row.name || row.title || row.$id)}
                            </option>
                          ))
                        : field.options
                            ?.filter(
                              (v) =>
                                field.key !== "role" ||
                                profile.role === "super_admin" ||
                                (profile.role === "department_admin"
                                  ? v === "shop_owner"
                                  : ["agriculture_officer", "shop_owner"].includes(v)),
                            )
                            .map((value) => (
                              <option value={value} key={value}>
                                {["en", "my"].includes(value)
                                  ? value === "my"
                                    ? "မြန်မာ"
                                    : "English"
                                  : t(value)}
                              </option>
                            ))}
                    </select>
                  ) : field.type === "file" ? (
                    <>
                      <input type="hidden" {...registerField(field.key)} />
                      <label className="upload-zone" htmlFor={`file-${field.key}`}>
                        <span className="upload-zone-icon">
                          {uploading ? <Spinner /> : <FileUp size={22} />}
                        </span>
                        <strong>{t("upload")}</strong>
                        <span>
                          {field.accept?.includes(".xlsx")
                            ? t("excelOnly")
                            : field.kind === "agricultural-documents"
                            ? t("uploadHint")
                            : "JPG, PNG, WEBP, PDF · 5 MB"}
                        </span>
                        <input
                          id={`file-${field.key}`}
                          type="file"
                          disabled={uploading}
                          multiple={field.multiple}
                          accept={field.accept || (
                            field.kind === "agricultural-documents"
                              ? ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                              : field.kind === "shop-verification-documents"
                                ? ".pdf,.jpg,.jpeg,.png"
                                : ".jpg,.jpeg,.png,.webp"
                          )}
                          onChange={(e) => {
                            void handleUpload(field, e.target.files);
                          }}
                        />
                      </label>
                      {values[field.key] ? (
                        <div className="uploaded-files">
                          {String(values[field.key])
                            .split(",")
                            .filter(Boolean)
                            .map((fileId) => (
                              <div key={fileId}>
                                <FileCheck2 size={15} />
                                <span>{uploadedNames[fileId.trim()] || t("fileId")}</span>
                                <button
                                  type="button"
                                  className="icon-button"
                                  aria-label={t("delete")}
                                  onClick={() =>
                                    setValue(
                                      field.key,
                                      getValues(field.key)
                                        .split(",")
                                        .filter((i) => i !== fileId)
                                        .join(","),
                                    )
                                  }
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            ))}
                        </div>
                      ) : null}
                    </>
                  ) : field.type === "checkbox" ? (
                    <select id={`field-${field.key}`} {...registerField(field.key)} className="premium-input">
                      <option value="true">{t("yes")}</option>
                      <option value="false">{t("no")}</option>
                    </select>
                  ) : field.key === "password" || field.key === "confirmPassword" ? (
                    <div className="password-input">
                      <input
                        id={`field-${field.key}`}
                        type={showPassword ? "text" : "password"}
                        {...registerField(field.key)}
                        autoComplete="new-password"
                        className="premium-input"
                      />
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  ) : (
                    <input
                      id={`field-${field.key}`}
                      type={
                        field.type === "number"
                          ? "number"
                          : field.type === "date"
                            ? "date"
                            : field.key === "email"
                              ? "email"
                              : "text"
                      }
                      step={field.type === "number" ? "any" : undefined}
                      {...registerField(field.key)}
                      className="premium-input"
                    />
                  )}
                  {field.type === "multi" ? <small>{t("commaHint")}</small> : null}
                  {errors[field.key] ? (
                    <p id={`error-${field.key}`} className="field-error" role="alert">{String(errors[field.key]?.message)}</p>
                  ) : null}
                </div>
              ))}
              {isNewStaff ? (
                <>
                  <div key="password-card" className="form-field">
                    <label className="card-label" htmlFor="field-password">
                      {t("password")}
                      <span className="required-star">*</span>
                    </label>
                    <div className="password-input">
                      <input
                        id="field-password"
                        type={showPassword ? "text" : "password"}
                        {...registerField("password")}
                        autoComplete="new-password"
                        className="premium-input"
                      />
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {errors.password ? (
                      <p id="error-password" className="field-error" role="alert">{String(errors.password?.message)}</p>
                    ) : null}
                  </div>
                  <div key="confirmPassword-card" className="form-field">
                    <label className="card-label" htmlFor="field-confirmPassword">
                      {t("confirmPassword")}
                      <span className="required-star">*</span>
                    </label>
                    <div className="password-input">
                      <input
                        id="field-confirmPassword"
                        type={showPassword ? "text" : "password"}
                        {...registerField("confirmPassword")}
                        autoComplete="new-password"
                        className="premium-input"
                      />
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {errors.confirmPassword ? (
                      <p id="error-confirmPassword" className="field-error" role="alert">{String(errors.confirmPassword?.message)}</p>
                    ) : null}
                  </div>
                </>
              ) : null}
            </fieldset>
            {submitError ? <p className="field-error" role="alert">{submitError}</p> : null}
          </form>
        </div>
        <div className="premium-modal-footer">
          <button
            type="button"
            className="button secondary"
            disabled={isSubmitting || uploading}
            onClick={onClose}
          >
            {t("cancel")}
          </button>
          <button
            type="submit"
            form="entity-form"
            className="button primary"
            disabled={isSubmitting || uploading || !!optionError}
          >
            {isSubmitting ? <Spinner /> : null}
            {t(isSubmitting ? "saving" : "save")}
          </button>
        </div>
    </Modal>
  );
}
