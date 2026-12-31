# Appwrite Storage

Physical bucket: **agricultural-documents**. Four additional buckets were rejected by the current plan. Logical categories therefore share this bucket; Flutter sends the category to the API rather than using it as a bucket ID.

| Category | Extensions | Limit | Visibility |
| --- | --- | --- | --- |
| agricultural-documents | PDF, DOCX, XLSX, TXT, CSV, JSON | 10 MB | Department staff; controlled public delivery only for published sources. |
| crop-report-images | JPG, JPEG, PNG, WEBP | 5 MB each | Authorized reviewers; never public. |
| product-images | JPG, JPEG, PNG, WEBP | 5 MB | Owner; controlled delivery for approved products/verified shops. |
| department-resources | Documents and images | 10 MB | Authorized department staff. |
| shop-verification-documents | PDF, JPG, JPEG, PNG | 5 MB | Owning shop role and department administrators. |

The bucket enables file security, encryption, antivirus and image metadata stripping. It has no bucket-level client grants. Each `file_records` row records category, owner, parent, MIME, size and bucket; its ID equals the physical file ID.

Frontend and backend enforce size limits. The backend checks extensions, image magic signatures, PDF/DOCX/XLSX signatures and JSON parsing. Knowledge uploads must be Excel (.xlsx) files; a sample template is served at `/samples/knowledge-upload-sample.xlsx`. Uploaded files are real Appwrite Storage objects.

`POST /files` uploads staff files. `GET /files/:id` checks ownership or report responsibility before returning base64 bytes. Browser previews use revocable Blob URLs. `DELETE /files/:id` rejects referenced files. Public delivery uses `/public/files/:id` and checks current publication/shop/product eligibility on every request, without public Storage grants.

Failed anonymous report submissions remove their uploaded files. Staff uploads removed from an unsaved form remain private and can be removed through the authorized file-delete endpoint.
