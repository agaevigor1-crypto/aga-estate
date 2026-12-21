export function verifyInstagramTarget(key: string, fetcher?: typeof fetch): Promise<void>;
export function sendInstagramUpload(input: {
  key: string; id: string; requestId: string; photos: string[]; caption: string; sourceUrl: string;
}, fetcher?: typeof fetch): Promise<{ ok: boolean; status: number; result: {
  success?: boolean; request_id?: string; results?: unknown; status?: string;
} }>;
export function checkRecordedLinks(key: string, url: string | null, draft: { id: string; source_url: string }, fetcher?: typeof fetch): Promise<boolean | null>;
