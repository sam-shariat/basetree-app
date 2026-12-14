import { trackStudioEvent } from "core/lib/studio/metrics";
import { uploadForScope } from "core/lib/uploads/client";
import { useAccount, useSignMessage } from "wagmi";
import { useAtomValue } from "jotai";
import { nameAtom } from "core/atoms";
import { studioAuthMessage, studioRequestDigest } from "core/lib/studio/auth";
import { useSetAtom } from "jotai";
import { pendingUploadsAtom } from "core/atoms";
import { useRef, useState } from "react";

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
  const name = useAtomValue(nameAtom);
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const scope = `${name}:${address?.toLowerCase() || ""}`;
  const currentScope = useRef(scope);
  currentScope.current = scope;
  const authorize = async (upload: Record<string, any>) => {
    if (!address || !name.endsWith(".base.eth")) throw new Error("Connect the wallet that manages this Basename before uploading.");
    const unsigned = { address, timestamp: Date.now(), nonce: crypto.randomUUID() };
    const message = studioAuthMessage(name, unsigned, studioRequestDigest({ name, draftProfile: { upload }, messages: [] }), "upload");
    const signature = await signMessageAsync({ message });
    if (currentScope.current !== scope) throw new Error("Your wallet or page changed. Please upload again.");
    return { name, proof: { ...unsigned, signature } };
  };
  const setPending = useSetAtom(pendingUploadsAtom);
  const [isLoading, setIsLoading] = useState(false);
  const [data, setData] = useState<string | null>(null);
  const [hasError, setHasError] = useState<Error | null>(null);

  const uploadJsonFile = async (
    jsonString: string,
    fileName: string = "data.json"
  ): Promise<UploadResult> => {
    setIsLoading(true);
    setPending(count => count + 1);
    setHasError(null);
    try {
      const upload = { type: "json", data: jsonString, fileName };
      const uri = await uploadForScope(upload, { scope, currentScope: () => currentScope.current, authorize });
      setData(uri);
      setIsLoading(false);
      return { uri, error: null };
    } catch (error: any) {
      trackStudioEvent("upload_failed");
      const message = error?.message || "Network error uploading JSON to IPFS";
      setHasError(new Error(message));
      setIsLoading(false);
      return { uri: null, error: message };
    } finally {
      setPending(count => Math.max(0, count - 1));
    }
  };

  const uploadBinaryFile = async (
    file: File,
    fileName?: string
  ): Promise<UploadResult> => {
    setIsLoading(true);
    setPending(count => count + 1);
    setHasError(null);
    try {
      const base64 = await fileToBase64(file);
      const upload = { type: "file", data: base64, fileName: fileName || file.name, mimeType: file.type || "application/octet-stream" };
      const uri = await uploadForScope(upload, { scope, currentScope: () => currentScope.current, authorize });
      setData(uri);
      setIsLoading(false);
      return { uri, error: null };
    } catch (error: any) {
      trackStudioEvent("upload_failed");
      const message = error?.message || "Network error uploading file to IPFS";
      setHasError(new Error(message));
      setIsLoading(false);
      return { uri: null, error: message };
    } finally {
      setPending(count => Math.max(0, count - 1));
    }
  };

  return { isLoading, data, hasError, uploadJsonFile, uploadBinaryFile };
};

export default useUploadJsonFile;
