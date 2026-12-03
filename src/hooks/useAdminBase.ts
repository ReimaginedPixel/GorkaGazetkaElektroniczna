import { useEffect, useState } from 'react';

/**
 * Adres bazowy serwera admina (do ładowania wgranych zdjęć z /uploads).
 * Zdjęcia wgrane w panelu leżą w <userData>/uploads i są serwowane przez
 * Express (electron/server.ts), nie przez Vite, więc renderer pobiera je z
 * localhost:<port panelu>. Zanim IPC odpowie (pierwsza klatka), używamy
 * domyślnego http://localhost:8137; prawdziwy port i protokół (https przy
 * ADMIN_TLS_*) przychodzą z getAdminInfo(). CSP w index.html musi zezwalać
 * na ten adres w img-src.
 */
export function useAdminBase(): string {
  const [base, setBase] = useState('http://localhost:8137');
  useEffect(() => {
    window.gazetka
      ?.getAdminInfo()
      .then((info) => setBase(`${info.protocol}://localhost:${info.port}`))
      .catch(() => {});
  }, []);
  return base;
}
