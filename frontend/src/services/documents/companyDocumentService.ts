import api from "@/lib/api";
import type { ApiResponse, CompanyDocumentRecord } from "@/types";

export async function fetchFounderDocuments(): Promise<CompanyDocumentRecord[]> {
  const response = await api.get<ApiResponse<CompanyDocumentRecord[]>>("/founder/documents");
  return response.data?.data ?? [];
}

export async function uploadFounderDocument(formData: FormData): Promise<CompanyDocumentRecord> {
  const response = await api.post<ApiResponse<CompanyDocumentRecord>>(
    "/founder/documents",
    formData
  );
  if (!response.data?.data) {
    throw new Error("Uploaded document payload was empty.");
  }
  return response.data.data;
}

export async function replaceFounderDocument(
  documentId: string,
  formData: FormData
): Promise<CompanyDocumentRecord> {
  const response = await api.post<ApiResponse<CompanyDocumentRecord>>(
    `/founder/documents/${documentId}/replace`,
    formData
  );
  if (!response.data?.data) {
    throw new Error("Replaced document payload was empty.");
  }
  return response.data.data;
}

export async function fetchInvestorAuthorizedDocuments(
  startupId?: string
): Promise<CompanyDocumentRecord[]> {
  const response = await api.get<ApiResponse<CompanyDocumentRecord[]>>("/investor/documents", {
    params: startupId ? { startup_id: startupId } : undefined,
  });
  return response.data?.data ?? [];
}

export async function openAuthenticatedDocument(
  endpointPath: string,
  filename?: string,
  download = false
): Promise<void> {
  const response = await api.get<Blob>(endpointPath, { responseType: "blob" });
  const blobUrl = URL.createObjectURL(response.data);

  if (download) {
    const link = document.createElement("a");
    link.href = blobUrl;
    link.setAttribute("download", filename || "document.pdf");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  } else {
    window.open(blobUrl, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  }
}
