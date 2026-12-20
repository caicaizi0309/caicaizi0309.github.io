export const REPOSITORY = 'caicaizi0309/caicaizi0309.github.io';
const API = `https://api.github.com/repos/${REPOSITORY}`;
const BRANCH = 'main';
const FOLDER = 'journal-data';
const TOKEN_KEY = 'rijibu.github.token';
const ID_PATTERN = /^[a-zA-Z0-9_-]{1,100}$/;

export function getToken() {
  try { return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || ''; }
  catch { return ''; }
}
export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
}
export function saveToken(token, remember) {
  clearToken();
  (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token.trim());
}
export function encodeUTF8(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
export function decodeUTF8(text) {
  return new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g, '')), c => c.charCodeAt(0)));
}
export function blobFromDataURL(value) {
  if (typeof value !== 'string' || value.length > 16000000) throw new Error('日记图片无效或过大');
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([a-zA-Z0-9+/=\r\n]+)$/.exec(value);
  if (!match) throw new Error('日记图片格式无法读取');
  return new Blob([Uint8Array.from(atob(match[2]), c => c.charCodeAt(0))], { type: match[1] });
}
export function validateEntry(raw) {
  if (!raw || !ID_PATTERN.test(raw.id) || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date) ||
      !['great','good','neutral','low'].includes(raw.mood) || typeof raw.text !== 'string' ||
      !Array.isArray(raw.people) || !raw.people.every(x => typeof x === 'string') ||
      !Number.isFinite(raw.createdAt) || !Number.isFinite(raw.updatedAt)) throw new Error('日记文件格式不正确');
  return { id: raw.id, date: raw.date, mood: raw.mood, text: raw.text,
    people: [...new Set(raw.people)], createdAt: raw.createdAt, updatedAt: raw.updatedAt };
}
function entryPath(id) {
  if (!ID_PATTERN.test(id)) throw new Error('日记编号无效');
  return `${FOLDER}/${id}.json`;
}
export class GitHubJournal {
  constructor({ fetcher = fetch, token = getToken } = {}) { this.fetcher = fetcher; this.token = token; }
  async request(path, { method = 'GET', body, token = this.token(), allow404 = false } = {}) {
    const headers = { Accept: 'application/vnd.github+json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body) headers['Content-Type'] = 'application/json';
    let response;
    try { response = await this.fetcher(`${API}${path}`, {
      method, headers, cache: 'no-store', credentials: 'omit',
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(45000)
    }); } catch { throw new Error('无法连接 GitHub，照片已留在本机；恢复网络后可重试'); }
    if (allow404 && response.status === 404) return null;
    if (!response.ok) {
      const messages = { 401: '上传凭证无效或已过期，请在「更多」里重新连接',
        403: 'GitHub 暂时拒绝访问：请检查 Contents 读写权限或稍后重试',
        404: '未找到仓库或凭证未授权此仓库', 409: '云端有新更改，请点击同步重试',
        422: '这篇日记已在云端或发生冲突，请重新同步', 429: 'GitHub 请求过于频繁，请稍后重试' };
      const error = new Error(messages[response.status] || `GitHub 同步失败（${response.status}）`);
      error.status = response.status; throw error;
    }
    return response.status === 204 ? null : response.json();
  }
  async verifyToken(token) {
    // Validate Contents:write without changing the published branch.
    await this.request('/git/blobs', { method: 'POST', token,
      body: { content: '{"journalConnectionCheck":true}', encoding: 'utf-8' } });
  }
  async list() {
    const root = await this.request(`/git/trees/${BRANCH}`);
    if (root.truncated) throw new Error('仓库目录不完整，暂不进行同步');
    const directory = root.tree.find(x => x.path === FOLDER && x.type === 'tree');
    if (!directory) return [];
    if (this.directorySha === directory.sha) return this.cachedFiles;
    const tree = await this.request(`/git/trees/${directory.sha}`);
    if (tree.truncated) throw new Error('日记目录不完整，暂不进行同步');
    this.directorySha = directory.sha;
    this.cachedFiles = tree.tree.filter(x => x.type === 'blob' && x.path.endsWith('.json') && ID_PATTERN.test(x.path.slice(0,-5)))
      .map(x => ({ id: x.path.slice(0,-5), sha: x.sha }));
    return this.cachedFiles;
  }
  async read(file) {
    const blob = await this.request(`/git/blobs/${file.sha}`);
    const raw = JSON.parse(decodeUTF8(blob.content));
    const entry = validateEntry(raw);
    if (entry.id !== file.id) throw new Error('日记编号与文件名不一致');
    return { ...entry, image: blobFromDataURL(raw.image), cloudSha: file.sha, syncState: 'synced' };
  }
  async upload(entry) {
    if (!this.token()) throw new Error('请先在「更多」连接 GitHub 上传');
    const metadata = validateEntry(entry);
    const imageBytes = new Uint8Array(await entry.image.arrayBuffer());
    let binary = '';
    for (let i = 0; i < imageBytes.length; i += 8192) binary += String.fromCharCode(...imageBytes.subarray(i,i+8192));
    const raw = { version: 1, ...metadata, image: `data:${entry.image.type};base64,${btoa(binary)}` };
    const content = encodeUTF8(JSON.stringify(raw));
    const path = entryPath(entry.id);
    const existing = await this.request(`/contents/${path}?ref=${BRANCH}`, { allow404: true });
    if (existing) {
      const remote = await this.read({ id: entry.id, sha: existing.sha });
      const sameMetadata = JSON.stringify(validateEntry(remote)) === JSON.stringify(metadata);
      const remoteBytes = new Uint8Array(await remote.image.arrayBuffer());
      if (sameMetadata && remote.image.type === entry.image.type && remoteBytes.length === imageBytes.length &&
          remoteBytes.every((byte, i) => byte === imageBytes[i])) return existing.sha;
      throw new Error('相同编号的日记在云端有不同内容，已保留两端数据，请先导出备份');
    }
    const result = await this.request(`/contents/${path}`, { method: 'PUT', body: {
      message: `Save journal ${entry.date}`, content, branch: BRANCH
    }});
    return result.content.sha;
  }
  async remove(entry) {
    if (!this.token()) throw new Error('删除云端日记需要先连接 GitHub');
    const path = entryPath(entry.id);
    const existing = await this.request(`/contents/${path}?ref=${BRANCH}`, { allow404: true });
    if (!existing) return;
    if (entry.cloudSha && existing.sha !== entry.cloudSha) throw new Error('云端日记已有更新，请先同步再删除');
    await this.request(`/contents/${path}`, { method: 'DELETE', body: {
      message: `Remove journal ${entry.date}`, sha: existing.sha, branch: BRANCH
    }});
  }
}

