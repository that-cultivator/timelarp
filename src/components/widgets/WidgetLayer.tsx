import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { DESIGN_H, DESIGN_W, getWidgetRenderModel } from '../../lib/widgets';
import { colors, fontFamilies } from '../../lib/tokens';
import type { Widget, WidgetRuntime } from '../../types';
import { clamp, cn } from '../../lib/utils';
import { WatermarkOverlay } from './WatermarkOverlay';

interface WidgetLayerProps {
  widgets: Widget[];
  runtime: WidgetRuntime;
  interactive?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onChange?: (widgets: Widget[]) => void;
  showWatermark?: boolean;
  className?: string;
}

interface DragSession {
  mode: 'move' | 'resize';
  widgetId: string;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  originW: number;
  originH: number;
}

const MIN_W = 150;
const MIN_H = 64;

export function WidgetLayer({
  widgets,
  runtime,
  interactive = false,
  selectedId = null,
  onSelect,
  onChange,
  showWatermark = true,
  className,
}: WidgetLayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  widthRef.current = width;

  const widgetsRef = useRef(widgets);
  widgetsRef.current = widgets;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(el.getBoundingClientRect().width);
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const u = width / DESIGN_W;
  const editable = interactive && Boolean(onChange);

  const beginDrag = useCallback(
    (event: ReactPointerEvent, widget: Widget, mode: DragSession['mode']) => {
      if (!editable) return;
      event.preventDefault();
      event.stopPropagation();
      onSelectRef.current?.(widget.id);
      const startWidth = widthRef.current || 1;
      const session: DragSession = {
        mode,
        widgetId: widget.id,
        startX: event.clientX,
        startY: event.clientY,
        originX: widget.x,
        originY: widget.y,
        originW: widget.w,
        originH: widget.h,
      };

      const onMove = (ev: PointerEvent) => {
        const deltaDesignX = ((ev.clientX - session.startX) / startWidth) * DESIGN_W;
        const deltaDesignY = ((ev.clientY - session.startY) / startWidth) * DESIGN_W;
        const list = widgetsRef.current;
        const target = list.find((item) => item.id === session.widgetId);
        if (!target) return;
        let next: Widget;
        if (session.mode === 'move') {
          next = {
            ...target,
            x: Math.round(clamp(session.originX + deltaDesignX, 0, DESIGN_W - target.w)),
            y: Math.round(clamp(session.originY + deltaDesignY, 0, DESIGN_H - target.h)),
          };
        } else {
          const x = target.x;
          const y = target.y;
          next = {
            ...target,
            w: Math.round(
              clamp(session.originW + deltaDesignX, Math.min(MIN_W, DESIGN_W - x), DESIGN_W - x),
            ),
            h: Math.round(
              clamp(session.originH + deltaDesignY, Math.min(MIN_H, DESIGN_H - y), DESIGN_H - y),
            ),
          };
        }
        onChangeRef.current?.(list.map((item) => (item.id === session.widgetId ? next : item)));
      };

      const onEnd = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        document.body.style.userSelect = '';
      };

      document.body.style.userSelect = 'none';
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onEnd);
    },
    [editable],
  );

  const handleLayerPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onSelectRef.current?.(null);
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handleLayerPointerDown}
      className={cn('absolute inset-0 select-none overflow-hidden', !editable && 'pointer-events-none', className)}
      style={{ pointerEvents: editable ? 'auto' : 'none' }}
    >
      {width > 0 &&
        widgets.map((widget) => {
          if (!widget.visible) return null;
          const model = getWidgetRenderModel(widget, runtime);
          const { theme } = model;
          const isSelected = editable && widget.id === selectedId;
          const widgetStyle: CSSProperties = {
            position: 'absolute',
            left: widget.x * u,
            top: widget.y * u,
            width: widget.w * u,
            height: widget.h * u,
            boxSizing: 'border-box',
            padding: `${model.padY * u}px ${model.padX * u}px`,
            backgroundColor: theme.bg,
            color: theme.text,
            border: theme.border ? `${Math.max(0.75, 1.5 * u)}px solid ${theme.border}` : undefined,
            borderRadius: 8 * u,
            opacity: widget.opacity / 100,
            pointerEvents: editable ? 'auto' : 'none',
            touchAction: editable ? 'none' : undefined,
            cursor: editable ? (isSelected ? 'grab' : 'pointer') : undefined,
            zIndex: isSelected ? 20 : 1,
            overflow: 'visible',
          };

          return (
            <div
              key={widget.id}
              data-widget-id={widget.id}
              data-widget-type={widget.type}
              style={widgetStyle}
              onPointerDown={(event) => {
                if (!editable) return;
                beginDrag(event, widget, 'move');
              }}
              onDoubleClick={(event) => {
                if (editable) {
                  event.stopPropagation();
                  onSelectRef.current?.(widget.id);
                }
              }}
            >
              <div
                className="pointer-events-none flex h-full w-full flex-col overflow-hidden"
                style={{
                  justifyContent: 'center',
                  alignItems: 'flex-start',
                  gap: model.gap * u,
                  textShadow: theme.shadow ? `0 ${2 * u}px ${10 * u}px rgba(0, 0, 0, 0.55)` : undefined,
                }}
              >
                {widget.type === 'custom' && model.custom ? (
                  <div
                    style={{
                      fontFamily: fontFamilies.display,
                      fontWeight: 700,
                      fontSize: model.custom.fontSize * u,
                      color: theme.text,
                      width: '100%',
                    }}
                  >
                    {model.custom.lines.map((line, index) => (
                      <div
                        key={index}
                        style={{
                          height: model.custom!.lineHeight * u,
                          lineHeight: `${model.custom!.lineHeight * u}px`,
                          whiteSpace: 'pre',
                          overflow: 'visible',
                        }}
                      >
                        {line || '\u00A0'}
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <span
                      style={{
                        fontFamily: fontFamilies.mono,
                        fontSize: model.labelSize * u,
                        fontWeight: 600,
                        lineHeight: 1,
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        color: theme.label,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {model.content.label}
                    </span>
                    <span
                      style={{
                        fontFamily: fontFamilies.sans,
                        fontSize: model.valueSize * u,
                        fontWeight: 700,
                        fontVariantNumeric: widget.type === 'timer' || widget.type === 'clock' ? 'tabular-nums' : undefined,
                        lineHeight: 1.05,
                        letterSpacing: '-0.01em',
                        color: theme.text,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {model.content.value}
                    </span>
                  </>
                )}
              </div>

              {isSelected && (
                <>
                  <span
                    aria-hidden
                    className="pointer-events-none absolute rounded-[9px]"
                    style={{
                      inset: -3,
                      border: `2px solid ${colors.clay}`,
                      boxShadow: '0 0 0 1px rgba(255,253,248,0.65)',
                    }}
                  />
                  <button
                    type="button"
                    aria-label="Resize widget"
                    onPointerDown={(event) => beginDrag(event, widget, 'resize')}
                    className="absolute flex touch-none items-center justify-center rounded-[5px] border-2 border-surface bg-clay shadow-[0_2px_8px_rgba(27,26,23,0.35)]"
                    style={{
                      width: 18,
                      height: 18,
                      right: -9,
                      bottom: -9,
                      cursor: 'nwse-resize',
                      zIndex: 5,
                    }}
                  >
                    <svg width="9" height="9" viewBox="0 0 10 10" fill="none" aria-hidden>
                      <path d="M2 8h6V2" stroke={colors.cream} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </>
              )}
            </div>
          );
        })}
      {showWatermark && width > 0 && <WatermarkOverlay u={u} />}
    </div>
  );
}
