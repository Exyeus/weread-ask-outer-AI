import type { DownloadPort, DownloadRequest } from "../../ports/download-port";

export class ChromeDownloadAdapter implements DownloadPort {
  async download(request: DownloadRequest): Promise<void> {
    const url = `data:${request.mimeType},${encodeURIComponent(request.content)}`;
    await browser.downloads.download({ url, filename: request.filename, saveAs: true });
  }
}
