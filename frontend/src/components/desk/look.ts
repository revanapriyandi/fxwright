import type { WorkspaceClassNames } from 'react-resizable-panels';
import type { PanelData } from './panel';

/**
 * The library brings no style of its own. A tabset at the side of the desk that is folded away
 * becomes a narrow strip, and its elements then carry `data-tab-placement=left`.
 */
export const LOOK: WorkspaceClassNames<PanelData | null> = {
  tabset: [
    'flex size-full min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border bg-card',
    'transition-opacity duration-200 data-tabset-dragging:opacity-40',
    'data-[tab-placement=left]:flex-row',
  ].join(' '),
  header: [
    'flex h-9 shrink-0 items-center border-b pr-1',
    'data-[tab-placement=left]:h-full data-[tab-placement=left]:w-9 data-[tab-placement=left]:flex-col',
    'data-[tab-placement=left]:border-b-0 data-[tab-placement=left]:pr-0 data-[tab-placement=left]:pb-1',
  ].join(' '),
  tabList: [
    'flex min-h-0 min-w-0 flex-1 items-stretch self-stretch overflow-x-auto overflow-y-hidden px-1 [scrollbar-width:none]',
    'data-[tab-placement=left]:flex-col data-[tab-placement=left]:overflow-x-hidden data-[tab-placement=left]:overflow-y-auto data-[tab-placement=left]:px-0 data-[tab-placement=left]:py-1',
  ].join(' '),
  tab: [
    'relative flex shrink-0 cursor-grab items-center px-2.5 text-xs font-medium whitespace-nowrap',
    'text-muted-foreground transition-[color,opacity] select-none hover:text-foreground active:cursor-grabbing',
    'data-tab-dragging:opacity-40',
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
    'after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full',
    'data-[tab-selected=true]:text-foreground data-[tab-selected=true]:after:bg-primary',
    'data-[tab-placement=left]:justify-center data-[tab-placement=left]:px-0 data-[tab-placement=left]:py-2.5 data-[tab-placement=left]:[writing-mode:vertical-rl]',
    'data-[tab-placement=left]:after:hidden',
  ].join(' '),
  toolbar: 'flex shrink-0 items-center gap-0.5 text-muted-foreground',
  tabPanels: 'min-h-0 min-w-0 flex-1',
  tabContent: 'h-full overflow-auto',
  // The shadow of the place where the panel will land. It glides from target to target.
  dropIndicator: [
    'rounded-lg border-2 border-dashed border-primary bg-primary/15 backdrop-blur-[2px]',
    'shadow-[0_0_40px_-4px_var(--primary),inset_0_0_40px_-12px_var(--primary)]',
    'transition-[inset,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
  ].join(' '),
  dragPreview: 'pointer-events-none',
  floatingTabset: 'rounded-lg shadow-2xl ring-1 ring-border',
};

export const SEPARATOR_LOOK = [
  'min-h-1.5 min-w-1.5 self-stretch rounded-full transition-colors outline-none',
  'data-[separator=hover]:bg-primary/60 data-[separator=active]:bg-primary focus-visible:bg-ring',
].join(' ');

export const MAXIMIZE_LOOK =
  'grid size-6 place-items-center rounded-md outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&>svg]:size-3.5';
