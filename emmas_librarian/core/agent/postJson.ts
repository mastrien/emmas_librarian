import http from 'node:http';

export interface HttpAnswer {
  status: number;
  text: string;
}

function readAnswer(response: http.IncomingMessage): Promise<HttpAnswer> {
  return new Promise((resolve, reject) => {
    const chunks: string[] = [];
    response.setEncoding('utf8');
    response.on('data', (chunk: string) => chunks.push(chunk));
    response.on('end', () => resolve({ status: response.statusCode ?? 0, text: chunks.join('') }));
    response.on('error', reject);
  });
}

/**
 * Posts a JSON text over plain HTTP and waits up to `timeoutMs` for the whole answer.
 *
 * It does not use `fetch`: Node's fetch gives up when the headers take more than 300 s, and llama-server only sends
 * them after generating the whole reply. On a slow card that failed as a bare "fetch failed" (Arca #280).
 *
 * Usage:
 *   const answer = await postJson('http://127.0.0.1:8089/v1/chat/completions', JSON.stringify(body), 60_000);
 */
export function postJson(url: string, body: string, timeoutMs: number): Promise<HttpAnswer> {
  return new Promise((resolve, reject) => {
    const options = { method: 'POST', headers: { 'content-type': 'application/json' } };
    const request = http.request(url, options, (response) => readAnswer(response).then(resolve, reject));
    const limit = setTimeout(() => request.destroy(new Error(`no answer in ${timeoutMs} ms`)), timeoutMs);
    request.on('error', reject);
    request.on('close', () => clearTimeout(limit));
    request.end(body);
  });
}
