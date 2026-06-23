import type { SVGProps, ComponentType } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function withSize(defaultSize: number) {
  return (WrappedComponent: ComponentType<IconProps>) => {
    return ({ size: s, width, height, ...rest }: IconProps) => (
      <WrappedComponent width={s ?? defaultSize} height={s ?? defaultSize} {...rest} />
    );
  };
}

// ── 通用操作 ──────────────────────────────────────────────────────────────────

export const ClipboardIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 2h4a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z" />
    <path d="M4 3.5h-.5A1.5 1.5 0 0 0 2 5v7.5A1.5 1.5 0 0 0 3.5 14h9a1.5 1.5 0 0 0 1.5-1.5V5a1.5 1.5 0 0 0-1.5-1.5H12" />
    <path d="M5 8h6M5 10.5h4" />
  </svg>
));

export const TrashIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 4h12M5 4V2.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V4M3.5 4l.7 8.4a1 1 0 0 0 1 .6h5.6a1 1 0 0 0 1-.6l.7-8.4" />
    <path d="M6.5 7v4M9.5 7v4" />
  </svg>
));

export const PinIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.5 2.5l3 3L8 11H5V8l5.5-5.5z" />
    <path d="M11 10v3.5M5 8H2" />
  </svg>
));

export const StarIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="currentColor" stroke="none">
    <path d="M8 1.5l1.7 3.5 3.8.5-2.8 2.7.7 3.8L8 10.2l-3.4 1.8.7-3.8-2.8-2.7 3.8-.5L8 1.5z" />
  </svg>
));

export const TagIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1.5 8.5L7 14l6-6-2-5H6l-4.5 4.5z" />
    <circle cx="7.5" cy="5.5" r="1" />
  </svg>
));

export const SearchIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5L14 14" />
  </svg>
));

export const CloseIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 4l8 8M12 4l-8 8" />
  </svg>
));

export const WarningIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 1.5L1.5 14h13L8 1.5z" />
    <path d="M8 5.5v4" />
    <path d="M8 12v.5" />
  </svg>
));

// ── 类型筛选 ──────────────────────────────────────────────────────────────────

export const FileTextIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 2h5l3.5 3.5V13a1 1 0 0 1-1 1h-7.5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z" />
    <path d="M9 2v3h3.5M5.5 7h5M5.5 9.5h5M5.5 12H8" />
  </svg>
));

export const ImageIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1.5" y="2.5" width="13" height="11" rx="1" />
    <circle cx="5.5" cy="6" r="1.5" />
    <path d="M1.5 12l3.5-3.5 2.5 2.5 2-2 3.5 3" />
  </svg>
));

export const FolderIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1.5 4.5a1 1 0 0 1 1-1h3.6l1.4 2h5.5a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1V4.5z" />
  </svg>
));

export const CodeIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5.5 5L2 8l3.5 3M10.5 5L14 8l-3.5 3" />
  </svg>
));

// ── 标题栏 ────────────────────────────────────────────────────────────────────

export const LightningIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6.5 1.5L3 9h4l-.5 5.5L11 7H7l1-5.5H6.5z" />
  </svg>
));

export const PlayIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="currentColor" stroke="none">
    <path d="M4 2.5l9 5.5-9 5.5v-11z" />
  </svg>
));

export const PauseIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="currentColor" stroke="none">
    <rect x="3" y="2" width="3.5" height="12" rx=".5" />
    <rect x="9.5" y="2" width="3.5" height="12" rx=".5" />
  </svg>
));

export const GearIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="8" cy="8" r="2.5" />
    <path d="M8 1.5v2M8 12.5v2M14.5 8h-2M3.5 8h-2M12.6 3.4l-1.4 1.4M4.8 11.2l-1.4 1.4M12.6 12.6l-1.4-1.4M4.8 4.8L3.4 3.4" />
  </svg>
));

// ── 设置面板 ──────────────────────────────────────────────────────────────────

export const PaletteIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="8" cy="8" r="6.5" />
    <circle cx="6" cy="6" r=".5" fill="currentColor" />
    <circle cx="10" cy="6" r=".5" fill="currentColor" />
    <circle cx="5.5" cy="9" r=".5" fill="currentColor" />
    <circle cx="10.5" cy="9" r=".5" fill="currentColor" />
    <circle cx="8" cy="11" r=".5" fill="currentColor" />
    <path d="M13 8h-2a3 3 0 0 1-3-3V3" />
  </svg>
));

export const LockIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3.5" y="8" width="9" height="6" rx="1" />
    <path d="M5 8V5a3 3 0 0 1 6 0v3" />
  </svg>
));

export const DrawerIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="currentColor" stroke="none">
    <rect x="1.5" y="2" width="13" height="3" rx=".5" />
    <rect x="1.5" y="6.5" width="13" height="3" rx=".5" />
    <rect x="1.5" y="11" width="13" height="3" rx=".5" />
  </svg>
));

export const InfoIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="8" cy="8" r="6.5" />
    <path d="M7.5 7.5H8v4h.5" />
    <circle cx="8" cy="5" r=".5" fill="currentColor" />
  </svg>
));

export const SunIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="8" cy="8" r="3" />
    <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.5 3.5l1.4 1.4M11.1 11.1l1.4 1.4M3.5 12.5l1.4-1.4M11.1 4.9l1.4-1.4" />
  </svg>
));

export const MoonIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="currentColor" stroke="none">
    <path d="M12.5 10.5A6 6 0 0 1 5.5 2 6 6 0 1 0 14 10.5z" />
  </svg>
));

export const MonitorIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1.5" y="2" width="13" height="9" rx="1" />
    <path d="M5 14h6M8 11v3" />
  </svg>
));

export const ProhibitIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="8" cy="8" r="6.5" />
    <path d="M4 4l8 8" />
  </svg>
));

// ── 其他 ──────────────────────────────────────────────────────────────────────

export const ChevronRightIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 4l4 4-4 4" />
  </svg>
));

export const ChevronLeftIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 4l-4 4 4 4" />
  </svg>
));

export const EmptyClipboardIcon = withSize(64)((props) => (
  <svg {...props} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M24 12h16a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4v-4a4 4 0 0 1 4-4z" opacity=".4" />
    <path d="M16 18h-2a6 6 0 0 0-6 6v26a6 6 0 0 0 6 6h36a6 6 0 0 0 6-6V24a6 6 0 0 0-6-6h-2" />
    <path d="M22 32h20M22 42h14" opacity=".6" />
  </svg>
));

export const GitHubIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="currentColor" stroke="none">
    <path fillRule="evenodd" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" clipRule="evenodd" />
  </svg>
));

export const BugIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="8" cy="10" r="4.5" />
    <path d="M8 5.5V3M5.5 7l-2.5-1M10.5 7l2.5-1M5.5 12l-2 2M10.5 12l2 2" />
    <circle cx="6.5" cy="9" r=".5" fill="currentColor" />
    <circle cx="9.5" cy="9" r=".5" fill="currentColor" />
  </svg>
));

export const ExportIcon = withSize(16)((props) => (
  <svg {...props} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 2v8M5 5l3-3 3 3M2.5 10v2.5a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V10" />
  </svg>
));
