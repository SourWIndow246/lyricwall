// Put an Electron window behind the desktop icons (live-wallpaper layer), Windows only.
// Handles both desktop layouts:
//   * classic (<= Win11 23H2): a top-level WorkerW sits behind the icons; parent into it.
//   * raised desktop (Win11 24H2+): Progman owns SHELLDLL_DefView and a WorkerW child;
//     parent into Progman and slot the window just below SHELLDLL_DefView.

const koffi = require('koffi');

const user32 = koffi.load('user32.dll');
const HWND = 'void *';

const FindWindowW = user32.func('void * __stdcall FindWindowW(const char16_t *cls, const char16_t *name)');
const FindWindowExW = user32.func('void * __stdcall FindWindowExW(void *parent, void *after, const char16_t *cls, const char16_t *name)');
const SendMessageTimeoutW = user32.func('intptr_t __stdcall SendMessageTimeoutW(void *hwnd, uint32_t msg, uintptr_t wp, intptr_t lp, uint32_t flags, uint32_t timeout, _Out_ uintptr_t *result)');
const EnumWindowsProc = koffi.proto('bool __stdcall LwEnumWindowsProc(void *hwnd, intptr_t lp)');
const EnumWindows = user32.func('bool __stdcall EnumWindows(LwEnumWindowsProc *cb, intptr_t lp)');
const SetParent = user32.func('void * __stdcall SetParent(void *child, void *parent)');
const SetWindowPos = user32.func('bool __stdcall SetWindowPos(void *hwnd, void *after, int x, int y, int cx, int cy, uint32_t flags)');
const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(void *hwnd, int idx)');
const SetWindowLongPtrW = user32.func('intptr_t __stdcall SetWindowLongPtrW(void *hwnd, int idx, intptr_t val)');
const GetSystemMetrics = user32.func('int __stdcall GetSystemMetrics(int idx)');
const SystemParametersInfoW = user32.func('bool __stdcall SystemParametersInfoW(uint32_t action, uint32_t param, void *pv, uint32_t winIni)');
const ShowWindow = user32.func('bool __stdcall ShowWindow(void *hwnd, int cmd)');
const ScreenToClient = user32.func('bool __stdcall ScreenToClient(void *hwnd, _Inout_ int *pt)');

const GWL_STYLE = -16;
const GWL_EXSTYLE = -20;
const WS_CHILD = 0x40000000;
const WS_POPUP = 0x80000000;
const WS_EX_TOOLWINDOW = 0x00000080;
const WS_EX_NOACTIVATE = 0x08000000;
const WS_EX_APPWINDOW = 0x00040000;
const SWP_NOACTIVATE = 0x0010;
const SWP_SHOWWINDOW = 0x0040;
const SWP_FRAMECHANGED = 0x0020;
const SM_XVIRTUALSCREEN = 76, SM_YVIRTUALSCREEN = 77;

const addr = p => (p ? koffi.address(p) : 0n);

function hwndOf(win) {
  const buf = win.getNativeWindowHandle();
  return koffi.decode(buf, HWND);
}

function findDesktop() {
  const progman = FindWindowW('Progman', null);
  if (!progman) return null;
  const out = [0];
  // Ask Progman to spawn the WorkerW behind the icons.
  SendMessageTimeoutW(progman, 0x052c, 0xd, 0x1, 0, 1000, out);
  SendMessageTimeoutW(progman, 0x052c, 0, 0, 0, 1000, out);

  const defViewInProgman = FindWindowExW(progman, null, 'SHELLDLL_DefView', null);
  if (defViewInProgman) {
    const workerChild = FindWindowExW(progman, null, 'WorkerW', null);
    if (workerChild) return { layout: 'raised', parent: progman, insertAfter: defViewInProgman, workerw: workerChild };
  }

  let workerw = null;
  const cb = koffi.register((hwnd) => {
    const dv = FindWindowExW(hwnd, null, 'SHELLDLL_DefView', null);
    if (dv) {
      workerw = FindWindowExW(null, hwnd, 'WorkerW', null);
      return false;
    }
    return true;
  }, koffi.pointer(EnumWindowsProc));
  EnumWindows(cb, 0);
  koffi.unregister(cb);
  if (workerw) return { layout: 'classic', parent: workerw, insertAfter: null, workerw };
  return { layout: 'fallback', parent: progman, insertAfter: null, workerw: null };
}

// bounds: physical-pixel rect of the target display { x, y, width, height }
function attach(win, physBounds) {
  const desk = findDesktop();
  if (!desk) throw new Error('desktop window not found');
  const h = hwndOf(win);

  let style = Number(GetWindowLongPtrW(h, GWL_STYLE));
  style = (style & ~WS_POPUP) | WS_CHILD;
  SetWindowLongPtrW(h, GWL_STYLE, style);
  let ex = Number(GetWindowLongPtrW(h, GWL_EXSTYLE));
  ex = (ex | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE) & ~WS_EX_APPWINDOW;
  SetWindowLongPtrW(h, GWL_EXSTYLE, ex);

  SetParent(h, desk.parent);
  place(h, desk, physBounds);
  return { layout: desk.layout, hwnd: h, desk };
}

function place(h, desk, b) {
  // Child coordinates are relative to the parent's client area.
  const pt = new Int32Array([b.x, b.y]);
  if (!ScreenToClient(desk.parent, pt)) {
    pt[0] = b.x - GetSystemMetrics(SM_XVIRTUALSCREEN);
    pt[1] = b.y - GetSystemMetrics(SM_YVIRTUALSCREEN);
  }
  SetWindowPos(h, desk.insertAfter, pt[0], pt[1], b.width, b.height, SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED);
}

// Keep our window just below the icon layer (Explorer or a later show() can re-stack it).
function restack(att) {
  if (!att || !att.desk) return;
  const SWP_NOMOVE = 0x0002, SWP_NOSIZE = 0x0001;
  if (att.desk.layout === 'raised') SetWindowPos(att.hwnd, att.desk.insertAfter, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
  else SetWindowPos(att.hwnd, null /* HWND_TOP within WorkerW */, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
}

function detach(win) {
  try {
    const h = hwndOf(win);
    ShowWindow(h, 0);
    SetParent(h, null);
  } catch { /* window may already be gone */ }
}

// Redraw the user's normal wallpaper (after our windows leave the desktop layer).
function refreshWallpaper() {
  try {
    const buf = Buffer.alloc(520 * 2);
    if (SystemParametersInfoW(0x0073 /* SPI_GETDESKWALLPAPER */, 520, buf, 0)) {
      SystemParametersInfoW(0x0014 /* SPI_SETDESKWALLPAPER */, 0, buf, 0);
    }
  } catch { /* ignore */ }
}

module.exports = { attach, detach, restack, refreshWallpaper, findDesktop, addr };
