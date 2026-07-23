export interface DownloadRequest {
  filename: string;
  mimeType: "text/markdown;charset=utf-8";
  content: string;
}

export interface DownloadPort {
  download(request: DownloadRequest): Promise<void>;
}
