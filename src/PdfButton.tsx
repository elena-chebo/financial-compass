import { useState, useRef } from "react";
import type { Report } from "./report";
export function PdfButton({
  report,
  log,
}: {
  report: Report;
  log: (kind: string) => void;
}) {
  const [open, set] = useState(false),
    [include, toggle] = useState(false),
    [error, fail] = useState(false),
    [busy, wait] = useState(false);
  const lock = useRef(false);
  async function generate() {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    fail(false);
    log("pdf_export_started");
    try {
      const { download } = await import("./report");
      await download(report, include);
      log("pdf_export_generated");
      set(false);
    } catch {
      fail(true);
      log("pdf_export_failed");
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  return (
    <>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          toggle(false);
          fail(false);
          set(true);
        }}
      >
        Скачать PDF
      </button>
      {open && (
        <div className="overlay">
          <section className="modal" role="dialog" aria-modal="true">
            <h2>Скачать PDF</h2>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={include}
                disabled={busy}
                onChange={(e) => toggle(e.target.checked)}
              />
              Включить мои доходы, расходы и исходные накопления
            </label>
            <p>
              Некоторые исходные суммы можно косвенно определить по результатам
              расчёта. Документ формируется в браузере.
            </p>
            {error && (
              <p role="alert">Не удалось создать PDF. Повторите попытку.</p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => set(false)}
              >
                Отмена
              </button>
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={generate}
              >
                Скачать
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
