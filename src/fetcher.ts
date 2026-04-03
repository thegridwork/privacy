export interface PageData {
  url: string;
  html: string;
  headers: Record<string, string>;
  statusCode: number;
  responseTime: number;
}

export async function fetchPage(url: string): Promise<PageData> {
  let targetUrl = url;
  if (!targetUrl.startsWith("http")) {
    targetUrl = `https://${targetUrl}`;
  }

  const start = Date.now();
  const resp = await fetch(targetUrl, {
    headers: {
      "User-Agent": "Gridwork-Privacy/1.0 (compliance audit; thegridwork.space)",
      Accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(30000),
  });

  const html = await resp.text();
  const responseTime = Date.now() - start;

  const headers: Record<string, string> = {};
  resp.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  return {
    url: resp.url || targetUrl,
    html,
    headers,
    statusCode: resp.status,
    responseTime,
  };
}
