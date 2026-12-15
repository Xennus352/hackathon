"use client";
import { Client, Realtime } from "appwrite";
import { appwriteConfig } from "./config";
export const browserClient = new Client()
  .setEndpoint(appwriteConfig.endpoint)
  .setProject(appwriteConfig.projectId);
export const realtime = new Realtime(browserClient);
