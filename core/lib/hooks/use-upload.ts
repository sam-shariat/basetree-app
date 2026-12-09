import { useState } from "react";

export interface UploadResult {
  uri: string | null;
  error: string | null;
}

interface UseUploadJsonFileReturn {
  isLoading: boolean;
  data: string | null;
  hasError: Error | null;
  uploadJsonFile: (
    jsonString: string,
    fileName?: string
  ) => Promise<UploadResult>;
  uploadBinaryFile: (file: File, fileName?: string) => Promise<UploadResult>;
}

interface UseUploadJsonFileArgs {
  client?: any;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

const useUploadJsonFile = (
  _args?: UseUploadJsonFileArgs
): UseUploadJsonFileReturn => {
  const [isLoading, setIsLoading] = useState(false);
  const [data, setData] = useState<string | null>(null);
  const [hasError, setHasError] = useState<Error | null>(null);

  const uploadJsonFile = async (
    jsonString: string,
    fileName: string = "data.json"
  ): Promise<UploadResult> => {
    setIsLoading(true);
    setHasError(null);
    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "json",
          data: jsonString,
          fileName,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.uri) {
        const message = body.error || `Upload failed (${response.status})`;
        const err = new Error(message);
        setHasError(err);
        setIsLoading(false);
        return { uri: null, error: message };
      }
      setData(body.uri);
      setIsLoading(false);
      return { uri: body.uri, error: null };
    } catch (error: any) {
      const message = error?.message || "Network error uploading JSON to IPFS";
      setHasError(new Error(message));
      setIsLoading(false);
      return { uri: null, error: message };
    }
  };

  const uploadBinaryFile = async (
    file: File,
    fileName?: string
  ): Promise<UploadResult> => {
    setIsLoading(true);
    setHasError(null);
    try {
      const base64 = await fileToBase64(file);
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "file",
          data: base64,
          fileName: fileName || file.name,
          mimeType: file.type || "application/octet-stream",
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.uri) {
        const message = body.error || `Upload failed (${response.status})`;
        const err = new Error(message);
        setHasError(err);
        setIsLoading(false);
        return { uri: null, error: message };
      }
      setData(body.uri);
      setIsLoading(false);
      return { uri: body.uri, error: null };
    } catch (error: any) {
      const message = error?.message || "Network error uploading file to IPFS";
      setHasError(new Error(message));
      setIsLoading(false);
      return { uri: null, error: message };
    }
  };

  return { isLoading, data, hasError, uploadJsonFile, uploadBinaryFile };
};

export default useUploadJsonFile;
