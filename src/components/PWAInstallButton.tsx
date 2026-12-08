import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Установить OrcaView как настольное приложение Windows (PWA)"
      >
        <Download className="h-3.5 w-3.5" />
        <span>Установить</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-base font-semibold text-slate-900">
                Установка OrcaView на Windows
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Закрыть"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                1. Нажмите кнопку <strong>«Поделиться»</strong> в панели Safari.
                <br />
                2. Выберите <strong>«На экран «Домой»»</strong>.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5 text-sm text-slate-600 leading-relaxed">
                <p>
                  В <strong>Microsoft Edge</strong> или <strong>Google Chrome</strong> на Windows
                  откройте приложение в отдельной вкладке браузера (вне встроенного предпросмотра):
                </p>
                <ol className="list-decimal list-inside space-y-1 text-slate-700">
                  <li>Нажмите значок установки в правой части адресной строки.</li>
                  <li>
                    Либо откройте меню браузера → <strong>Приложения</strong> →{' '}
                    <strong>Установить OrcaView</strong>.
                  </li>
                </ol>
                <p className="text-xs text-slate-500 pt-1">
                  После установки OrcaView запускается в собственном окне Windows и работает полностью
                  офлайн — все файлы расчётов обрабатываются локально.
                </p>
              </div>
            )}
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                Понятно
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 shadow-sm">
      <span aria-hidden="true">▲</span>
      <span>Офлайн-режим — локальная обработка активна</span>
    </div>
  );
};
