export const styles = String.raw`
.deepseek-flow-root{--df-border:var(--dsw-alias-border-l1);--df-border-strong:var(--dsw-alias-border-l2);--df-bg:var(--dsw-alias-bg-base);--df-layer:var(--dsw-alias-bg-layer-1);--df-layer-2:var(--dsw-alias-bg-layer-2);--df-brand:var(--dsw-alias-brand-primary);--df-accent:var(--dsw-alias-state-business-primary,var(--dsw-alias-link,var(--df-brand)));--df-on-brand:var(--dsw-alias-label-primary-inverse,var(--dsw-alias-label-reverse,var(--df-bg)));--df-ink:var(--dsw-alias-label-primary);--df-ink-2:var(--dsw-alias-label-secondary);--df-ok:var(--dsw-alias-state-success-primary);--df-warn:var(--dsw-alias-state-warn-primary);--df-err:var(--dsw-alias-state-error-primary);position:relative;inset:auto;width:100%;height:100%;max-height:100vh;min-height:0;display:grid;grid-template-rows:minmax(0,1fr);background:var(--df-bg);color:var(--df-ink);font:13px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;overflow:hidden}
.deepseek-flow-root *{box-sizing:border-box}
.deepseek-flow-root button,.deepseek-flow-root input,.deepseek-flow-root select,.deepseek-flow-root textarea{font:inherit}
.deepseek-flow-root button{cursor:pointer}
.df-studio-body{display:contents}
.df-studio-body[hidden]{display:none}
.df-footer{grid-column:1/-1;display:flex;align-items:center;min-width:0;padding:3px 12px;gap:12px;background:var(--df-layer);border-top:1px solid var(--df-border)}
.df-run-strip{grid-column:1/-1;min-width:0;container-type:inline-size}
.df-confirm.df-versions{width:min(760px,94vw);color:var(--df-ink)}
.df-versions select{max-width:100%;padding:6px;color:var(--df-ink);background:var(--df-layer-2);border:1px solid var(--df-border);border-radius:6px}
.df-versions__docs{max-height:54vh;overflow:auto;margin-top:12px;overscroll-behavior:contain}
.df-versions summary{padding:5px;cursor:pointer;font-weight:600}
.df-versions pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--df-layer-2);padding:10px;font:12px/1.6 ui-monospace,monospace}
.df-versions::backdrop{background:color-mix(in srgb,var(--df-bg) 70%,transparent)}
.df-titlebar__rev{margin-left:auto;color:var(--df-ink-2);font:9px/1 ui-monospace,SFMono-Regular,Menlo,monospace;opacity:.72}
.df-main{min-height:0;overflow:hidden;container-type:inline-size}
.df-toolbar{grid-column:1/-1;min-width:0;min-height:48px;display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--df-layer);border-bottom:1px solid var(--df-border);flex-wrap:wrap;position:relative;z-index:8}
.df-toolbar>*{flex:none}
.df-toolbar .df-toolbar__spacer{flex:1 0 0}
.df-toolbar__brand{font-size:13px;font-weight:750;letter-spacing:-.01em;color:var(--df-ink)}
.df-toolbar .df-btn{font-size:12px;line-height:18px;min-height:31px;padding:5px 9px}
.df-toolbar .df-btn[aria-pressed=true]{border-color:var(--df-accent);color:var(--df-accent)}
.df-toolbar .df-btn.is-primary:disabled{color:var(--df-ink-2);border-color:var(--df-border);background:var(--df-layer)}
.df-file-menu{position:relative}
.df-file-menu summary{list-style:none;cursor:pointer}
.df-file-menu summary::-webkit-details-marker{display:none}
.df-file-menu summary::after{content:"⌄";margin-left:7px;color:var(--df-ink-2)}
.df-file-actions{position:absolute;top:calc(100% + 5px);left:0;min-width:144px;display:grid;gap:2px;background:var(--df-layer);border-radius:10px;padding:4px;box-shadow:0 8px 24px color-mix(in srgb,var(--df-ink) 12%,transparent);border:1px solid var(--df-border-strong)}
.df-file-actions .df-btn{border-color:transparent;text-align:left}
.df-file-actions .df-btn:hover{transform:none;background:var(--df-layer-2)}
.df-file-actions .df-btn:last-child{border-top-color:var(--df-border);border-radius:0 0 6px 6px}
@container (max-width:940px){.df-toolbar{gap:5px;padding:6px 8px}.df-toolbar .df-btn{padding:4px 6px;font-size:11px}.df-toolbar select{max-width:19cqw}}
.df-toolbar select{max-width:min(32vw,260px)}
@container (max-width:870px){.df-toolbar select{max-width:clamp(112px,20cqw,166px)}}
@container (max-width:690px){.df-toolbar select{max-width:clamp(110px,28cqw,180px)}.df-toolbar .df-toolbar__spacer{display:none}.df-viewswitch__btn{padding:3px 7px;font-size:11px}}
.df-toolbar>label{display:flex;align-items:center;gap:7px;color:var(--df-ink-2);font-size:12px}
.df-toolbar select,.df-toolbar input,.df-toolbar textarea{border:1px solid var(--df-border-strong);border-radius:7px;background:var(--df-layer-2);color:var(--df-ink);padding:6px 8px;outline:0}
.df-toolbar input:focus,.df-toolbar select:focus,.df-toolbar textarea:focus{border-color:var(--df-brand)}
.df-btn{border:1px solid var(--df-border-strong);border-radius:8px;background:var(--df-layer-2);color:var(--df-ink);padding:6px 11px;transition:border-color .15s ease,transform .15s ease,background .15s ease}
.df-btn:hover{border-color:var(--df-brand);transform:translateY(-1px)}
.df-btn.is-primary{border-color:var(--df-brand);background:var(--df-brand);color:var(--df-on-brand);font-weight:650}
.df-btn.is-ghost{background:transparent}
.df-btn:disabled{opacity:.5;cursor:default}
 .df-btn.is-disabled{opacity:.45;cursor:not-allowed}
.df-status{color:var(--df-ink-2);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-studio{position:relative;height:100%;display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;min-height:0;min-width:0;background:var(--df-bg);overflow:hidden}
.df-canvas-shell{container-type:inline-size;position:relative;flex:1;min-width:0;display:flex;flex-direction:column;background:var(--df-bg);overflow:hidden}
.df-canvas-stage{position:relative;flex:1;min-height:0;display:flex;overflow:hidden}
.df-canvas{flex:1;min-height:0;position:relative;overflow:hidden;touch-action:none;user-select:none;background-color:var(--df-bg);background-image:radial-gradient(circle,var(--df-border-strong) 1.1px,transparent 1.2px),radial-gradient(circle at 50% 0%,color-mix(in srgb,var(--df-brand) 6%,transparent),transparent 42%);background-size:24px 24px,100% 100%;cursor:grab}
.df-canvas.is-panning{cursor:grabbing}
.df-graph__stage{position:absolute;left:0;top:0;width:1px;height:1px;transform-origin:0 0;will-change:transform}
.df-graph__edges{position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none}
.df-graph__edge{fill:none!important;stroke:color-mix(in srgb,var(--df-ink-2) 65%,var(--df-border));stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke;pointer-events:none}
@supports (fill:context-stroke){.df-graph__edges marker path{fill:context-stroke}}
.df-graph__edge.is-selected{stroke:var(--df-accent);stroke-width:2.6;filter:drop-shadow(0 0 4px color-mix(in srgb,var(--df-brand) 58%,transparent))}
.df-graph__edge.is-feedback{stroke:var(--df-warn);stroke-dasharray:8 5;filter:drop-shadow(0 0 2px color-mix(in srgb,var(--df-warn) 42%,transparent))}
.df-graph__edge-hit{fill:none!important;stroke:transparent;stroke-width:18;vector-effect:non-scaling-stroke;pointer-events:stroke;cursor:pointer}
.df-graph__connection{fill:none!important;stroke:var(--df-brand);stroke-width:2;stroke-dasharray:7 5;vector-effect:non-scaling-stroke;pointer-events:none}
.df-graph__label-bg{fill:var(--df-layer);stroke:var(--df-border);stroke-width:1;vector-effect:non-scaling-stroke}
.df-graph__label{fill:var(--df-ink);font-size:10px;font-weight:750;text-anchor:middle;dominant-baseline:middle;pointer-events:none}
.df-graph__node{position:absolute;width:208px;height:116px;pointer-events:auto;cursor:grab}
.df-graph__node.is-dragging{cursor:grabbing}
.df-graph__node.is-connect-target{outline:2px solid var(--df-brand);outline-offset:3px;box-shadow:0 0 0 4px color-mix(in srgb,var(--df-brand) 14%,transparent),0 10px 28px color-mix(in srgb,var(--df-ink) 18%,transparent)}
.df-graph__node.is-connect-target .df-graph__handle--target{transform:translateY(-50%) scale(1.25);background:var(--df-brand)}
.df-graph__handle{position:absolute;z-index:4;top:50%;width:13px;height:13px;padding:0;border:2px solid var(--df-bg);border-radius:50%;background:var(--df-brand);transform:translateY(-50%);cursor:crosshair;box-shadow:0 0 0 1px color-mix(in srgb,var(--df-brand) 65%,var(--df-border-strong));transition:transform .14s ease,box-shadow .14s ease}
.df-graph__handle:hover,.df-graph__handle:focus-visible{transform:translateY(-50%) scale(1.18);box-shadow:0 0 0 5px color-mix(in srgb,var(--df-brand) 18%,transparent);outline:0}
.df-graph__handle--target{left:-6px}
.df-graph__handle--source{right:-6px}
.df-graph__controls{position:absolute;z-index:8;left:12px;bottom:12px;display:grid;border:1px solid var(--df-border-strong);border-radius:9px;overflow:hidden;background:var(--df-layer);box-shadow:0 8px 20px color-mix(in srgb,var(--df-ink) 9%,transparent)}
.df-graph__controls button{width:32px;height:30px;border:0;border-bottom:1px solid var(--df-border);background:var(--df-layer-2);color:var(--df-ink);font-weight:750}
.df-graph__controls button:last-child{border-bottom:0}
.df-graph__controls button:hover{background:color-mix(in srgb,var(--df-brand) 10%,var(--df-layer-2));color:var(--df-brand)}
.df-empty-flow{position:absolute;inset:0;z-index:6;display:grid;place-items:center;padding:24px;pointer-events:none}
.df-empty-flow__card{max-width:430px;padding:22px 26px;border:1px dashed var(--df-border-strong);border-radius:14px;background:var(--df-layer);color:var(--df-ink-2);font-size:12px;line-height:1.7;text-align:center;box-shadow:0 10px 30px color-mix(in srgb,var(--df-ink) 10%,transparent)}
.df-empty-flow__card strong{display:block;margin-bottom:6px;color:var(--df-ink);font-size:13px}
.df-topology-apply{position:absolute;z-index:14;right:18px;bottom:18px;display:flex;filter:drop-shadow(0 10px 22px color-mix(in srgb,var(--df-ink) 20%,transparent))}
.deepseek-flow-root .df-topology-apply>.df-btn{min-height:42px;display:inline-flex;align-items:center;gap:8px;padding:8px 13px;border-radius:12px}
.df-topology-apply__icon{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:color-mix(in srgb,var(--df-on-brand) 20%,transparent);font-size:12px;font-weight:850}
.df-topology-apply__count{display:grid;place-items:center;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:color-mix(in srgb,var(--df-on-brand) 18%,transparent);font-size:10px;font-weight:800}
.df-node{display:flex;flex-direction:column;width:100%;height:100%;padding:9px 14px;border:1px solid var(--df-border-strong);border-radius:12px;background:color-mix(in srgb,var(--df-layer) 96%,var(--df-brand) 4%);color:var(--df-ink);box-shadow:0 8px 24px color-mix(in srgb,var(--df-ink) 9%,transparent);transition:border-color .16s ease,box-shadow .16s ease,transform .16s ease;overflow:hidden}
.df-node:hover{border-color:color-mix(in srgb,var(--df-brand) 55%,var(--df-border-strong));box-shadow:0 12px 30px color-mix(in srgb,var(--df-ink) 12%,transparent)}
.df-node.is-selected{border-color:var(--df-brand);box-shadow:0 0 0 3px color-mix(in srgb,var(--df-brand) 18%,transparent),0 12px 30px color-mix(in srgb,var(--df-ink) 12%,transparent)}
.df-node__kind{font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:var(--df-ink-2);margin-bottom:2px}
.df-node__label{font-weight:650;font-size:13px;word-break:break-word}
.df-node__prompt{margin:4px 0;line-height:1.35;min-height:0;font-size:11px;color:var(--df-ink-2);white-space:pre-wrap;max-height:34px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.df-node__file{margin-top:auto;padding-top:4px;flex:none;border-top:1px solid var(--df-border);font:10px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--df-ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-node .df-node__label{flex:none;font-size:var(--df-node-title,14px);line-height:1.22;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.df-node .df-node__kind,.df-node .df-node__run{flex:none;font-size:var(--df-node-meta,10px)}
.df-graph__stage.is-overview .df-node{justify-content:center;gap:5px}
.df-graph__stage.is-overview .df-node__file,.df-graph__stage.is-overview .df-node__prompt{display:none}
.df-graph__stage.is-overview .df-node__run{position:static;align-self:flex-start;max-width:100%}
.df-graph__stage.is-overview .df-node:has(.df-node__run) .df-node__kind{display:none}
.df-graph__stage.is-overview .df-node__kind{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-node--input .df-node__kind{color:var(--df-ok)}
.df-node--agent .df-node__kind{color:var(--df-brand)}
.df-node--mapAgent .df-node__kind{color:var(--df-warn)}
.df-node--condition .df-node__kind{color:var(--df-warn)}
.df-node--merge .df-node__kind{color:var(--df-ink-2)}
.df-node--output .df-node__kind{color:var(--df-accent)}
.df-docrail{min-width:0;width:auto;display:flex;flex-direction:column;background:var(--df-layer);min-height:0;overflow:hidden}
.df-docrail.is-collapsed{visibility:hidden;pointer-events:none}
.df-docrail__head{position:relative;min-height:58px;padding:12px 14px 10px;border-bottom:1px solid var(--df-border)}
.df-docrail__title{font-size:13px;font-weight:700;color:var(--df-ink)}
.df-docrail__note{margin-top:3px;font-size:10px;line-height:1.45;color:var(--df-ink-2)}
.df-docrail__list{flex:1 1 0;height:0;min-height:0;overflow:auto;overscroll-behavior:contain;padding:9px;display:flex;flex-direction:column;gap:6px;scrollbar-width:thin}
.df-docgroup{padding:5px 7px 2px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--df-ink-2)}
.df-docitem{width:100%;display:grid;grid-template-columns:24px minmax(0,1fr);gap:9px;align-items:center;text-align:left;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--df-ink);padding:8px}
.df-docitem:hover{background:var(--df-layer-2);border-color:var(--df-border)}
.df-docitem.is-active{background:color-mix(in srgb,var(--df-accent) 10%,var(--df-layer));border-color:color-mix(in srgb,var(--df-accent) 45%,var(--df-border));color:var(--df-accent)}
.df-docitem__icon{width:24px;height:28px;border:1px solid currentColor;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:800;opacity:.76}
.df-docitem__label{display:block;font-size:12px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-docitem__path{display:block;font:9px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--df-ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-inspector{min-width:0;width:auto;height:100%;max-height:100%;display:flex;flex-direction:column;background:var(--df-layer);overflow:hidden;min-height:0}
 .df-inspector__scroll{flex:1 1 0;height:0;min-height:0;overflow:auto;overscroll-behavior:contain;padding:15px;display:flex;flex-direction:column;gap:11px;scrollbar-width:thin}
 .df-inspector__scroll>*{flex-shrink:0}
 .df-inspector>*{flex-shrink:0}
.df-inspector.is-collapsed{visibility:hidden;pointer-events:none;padding:0}
.df-inspector h3{margin:0;font-size:14px;color:var(--df-ink)}
.df-inspector label{display:grid;gap:4px;color:var(--df-ink-2);font-size:12px}
.df-inspector input,.df-inspector select,.df-inspector textarea{width:100%;border:1px solid var(--df-border-strong);border-radius:7px;background:var(--df-layer-2);color:var(--df-ink);padding:6px 8px;outline:0}
.df-inspector textarea{min-height:92px;resize:none;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;line-height:1.55}
.df-inspector textarea.df-markdown-editor{min-height:300px;max-height:60vh;resize:none;background:var(--df-bg);border-radius:10px;overflow-y:auto;scrollbar-width:thin}
.df-advanced{border:1px solid var(--df-border);border-radius:9px;background:var(--df-layer-2);padding:0 9px}
.df-advanced summary{cursor:pointer;padding:8px 0;color:var(--df-ink-2);font-size:11px;font-weight:650}
.df-advanced__content{display:grid;gap:9px;padding:0 0 10px}
.df-pathbox{display:flex;flex-direction:column;gap:2px;padding:9px 10px;border:1px solid var(--df-border);border-radius:9px;background:var(--df-layer-2)}
.df-pathbox__label{font-size:10px;color:var(--df-ink-2)}
.df-pathbox__value{font:10px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--df-ink);word-break:break-all}
.df-path-details summary{color:var(--df-ink-2);font-size:12px;cursor:pointer}
.df-path-details[open] summary{margin-bottom:5px}
.df-inspector .df-master-editor{flex:1;grid-template-rows:auto minmax(240px,1fr)}
.df-inspector .df-master-editor textarea.df-markdown-editor{min-height:0;max-height:none;font-size:12px;line-height:1.6;padding:10px}
.df-inspector .df-empty{color:var(--df-ink-2);font-size:12px}
.df-addbar{flex:none;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 14px;border-top:1px solid var(--df-border);background:var(--df-layer)}
.df-addbar button{font-size:11px;padding:4px 8px}
@container (max-width:820px){.df-connect-hint{display:none}.df-addbar{padding:7px;gap:5px}.df-addbar button{padding:4px 6px}}
.df-connect-hint{margin-left:auto;color:var(--df-ink-2);font-size:10px;line-height:1.4;white-space:normal}
.df-iconbtn{width:32px;height:32px;padding:0;display:inline-flex;align-items:center;justify-content:center;font-size:16px}
.df-splitter{position:relative;z-index:12;min-width:9px;width:9px;cursor:col-resize;touch-action:none;background:var(--df-layer);outline:0}
.df-splitter::before{content:"";position:absolute;inset:0 3px;background:var(--df-border)}
.df-splitter::after{content:"";position:absolute;top:50%;left:50%;width:3px;height:42px;transform:translate(-50%,-50%);border-radius:999px;background:var(--df-border-strong);box-shadow:0 -7px 0 var(--df-border-strong),0 7px 0 var(--df-border-strong)}
.df-splitter:hover::before,.df-splitter:focus-visible::before,.df-splitter.is-dragging::before{inset:0 2px;background:var(--df-brand)}
.df-splitter.is-collapsed{background:color-mix(in srgb,var(--df-brand) 5%,var(--df-layer))}
.df-splitter.is-collapsed::after{background:var(--df-brand);box-shadow:0 -7px 0 var(--df-brand),0 7px 0 var(--df-brand)}
.df-assistant-splitter{position:relative;z-index:10;flex:none;height:8px;cursor:row-resize;touch-action:none;background:var(--df-layer)}
.df-assistant-splitter::before{content:"";position:absolute;inset:3px 0;background:var(--df-border)}
.df-assistant-splitter::after{content:"";position:absolute;left:50%;top:50%;width:44px;height:3px;transform:translate(-50%,-50%);border-radius:999px;background:var(--df-border-strong)}
.df-assistant-splitter:hover::before,.df-assistant-splitter:focus-visible::before,.df-assistant-splitter.is-dragging::before{inset:2px 0;background:var(--df-brand)}
.df-assistant{flex:none;background:var(--df-layer);min-height:44px;display:flex;flex-direction:column;overflow:hidden}
.df-assistant.is-open{max-height:min(440px,54%)}
.df-assistant__head{height:46px;flex:none;display:flex;align-items:center;gap:8px;padding:7px 14px}
.df-assistant__spark{width:27px;height:27px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--df-brand) 12%,var(--df-layer));color:var(--df-brand);font-weight:800}
.df-assistant__title{font-size:11px;font-weight:750;color:var(--df-ink);white-space:nowrap}
.df-assistant__target{max-width:190px;padding:3px 8px;border:1px solid var(--df-border);border-radius:999px;color:var(--df-ink-2);font:9px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .df-assist-menu-wrap{position:relative;display:flex;align-items:center;flex:none}
 .deepseek-flow-root .df-assist-menu-btn{display:inline-flex;align-items:center;gap:4px;max-width:170px;border:1px solid var(--df-border-strong);border-radius:999px;background:var(--df-layer-2);color:var(--df-ink);padding:2px 8px;font-size:9px;line-height:1.35;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .deepseek-flow-root .df-assist-menu-btn:hover{border-color:var(--df-brand)}
 .deepseek-flow-root .df-assist-menu-caret{font-size:8px;color:var(--df-ink-2);flex:none}
 .df-assist-menu{position:absolute;top:calc(100% + 6px);left:0;z-index:40;min-width:230px;max-height:340px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;padding:6px;border:1px solid var(--df-border-strong);border-radius:14px;background:var(--df-layer);box-shadow:0 14px 36px color-mix(in srgb,var(--df-ink) 16%,transparent)}
 .deepseek-flow-root .df-assist-menu-item{display:flex;align-items:center;gap:6px;text-align:left;border:0;border-radius:10px;background:transparent;color:var(--df-ink);padding:8px 11px;font-size:11px;cursor:pointer}
 .deepseek-flow-root .df-assist-menu-item:hover{background:var(--df-layer-2)}
 .deepseek-flow-root .df-assist-menu-back{display:flex;align-items:center;border:0;border-radius:10px;background:transparent;color:var(--df-ink-2);padding:7px 11px;font-size:11px;cursor:pointer}
 .deepseek-flow-root .df-assist-menu-back:hover{background:var(--df-layer-2)}
.df-assistant__actions{margin-left:auto;display:flex;align-items:center;gap:6px;flex:none}
.df-assistant__head .df-btn{font-size:10px;padding:4px 8px}
.df-assistant__toggle{width:28px;height:28px;padding:0;font-size:14px}
.df-assistant__body{min-height:0;flex:1;display:grid;grid-template-columns:minmax(230px,.72fr) minmax(360px,1.28fr);gap:10px;padding:0 14px 12px;overflow:hidden}
.df-assistant__control{display:flex;min-width:0;min-height:0;flex-direction:column;gap:7px;padding:9px;border:1px solid var(--df-border);border-radius:12px;background:var(--df-layer-2);overflow:hidden}
.df-assistant__control label{flex:none;font-size:10px;color:var(--df-ink-2)}
.df-assistant__control input,.df-assistant__preview textarea{width:100%;border:1px solid var(--df-border-strong);border-radius:8px;background:var(--df-layer-2);color:var(--df-ink);padding:7px 9px;outline:0}
.df-assistant__control input:focus,.df-assistant__preview textarea:focus{border-color:var(--df-brand)}
.df-assistant__summary{display:flex;align-items:center;gap:6px;font-size:10px;color:var(--df-ink-2);min-height:24px}
.df-count{appearance:none;padding:2px 7px;border-radius:999px;background:var(--df-layer-2);border:1px solid var(--df-border);font-size:9px;line-height:1.4;cursor:pointer}
.df-count.is-error{color:var(--df-err)}
.df-count.is-warning{color:var(--df-warn)}
.df-count:hover,.df-count:focus-visible{border-color:currentColor;outline:0}
.df-count.is-active{background:color-mix(in srgb,currentColor 14%,var(--df-layer-2));border-color:currentColor;box-shadow:inset 0 0 0 1px currentColor}
.df-findings{flex:1 1 0;height:0;min-height:0;overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:5px;padding-right:3px;scrollbar-width:thin}
.df-finding{display:grid;grid-template-columns:7px minmax(0,1fr);gap:7px;width:100%;text-align:left;border:0;border-radius:7px;background:var(--df-layer-2);color:var(--df-ink);padding:6px 8px}
.df-finding:hover{background:color-mix(in srgb,var(--df-brand) 7%,var(--df-layer-2))}
.df-finding__dot{width:7px;height:7px;border-radius:50%;margin-top:5px;background:var(--df-ink-2)}
.df-finding.is-error .df-finding__dot{background:var(--df-err)}
.df-finding.is-warning .df-finding__dot{background:var(--df-warn)}
.df-finding__doc{display:block;color:var(--df-brand);font:8px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:2px}
.df-finding__message{display:block;font-size:10px;line-height:1.4}
.df-finding__suggestion{display:block;color:var(--df-ink-2);font-size:9px;line-height:1.35;margin-top:2px}
.df-assistant__preview{min-width:0;min-height:0;display:flex;flex-direction:column;border:1px solid var(--df-border);border-radius:12px;background:var(--df-bg);overflow:hidden}
.df-assistant__preview-head{position:sticky;z-index:2;top:0;flex:none;min-height:40px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-bottom:1px solid var(--df-border);background:var(--df-layer-2);font-size:10px;color:var(--df-ink-2)}
.df-assistant__preview-head>span:last-child{display:inline-flex;align-items:center;gap:6px}
.df-assistant__preview-title{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-assistant__preview textarea{flex:1;min-height:0;resize:none;overflow:auto;overscroll-behavior:contain;border:0;border-radius:0 0 12px 12px;padding:10px 12px;font:10px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--df-bg);scrollbar-width:thin}
.df-assistant__pending{flex:1;min-height:0;display:grid;place-items:center;padding:18px;color:var(--df-ink-2);font-size:11px;text-align:center;overflow:auto}
.df-confirm-backdrop{position:absolute;z-index:40;inset:0;display:grid;place-items:center;padding:20px;background:color-mix(in srgb,var(--df-bg) 72%,transparent);backdrop-filter:blur(4px)}
.df-resident-backdrop{position:absolute;z-index:60;inset:0;display:grid;place-items:center;padding:20px;background:color-mix(in srgb,var(--df-bg) 78%,transparent);backdrop-filter:blur(6px)}
.df-confirm{width:min(540px,100%);max-height:calc(100vh - 40px);overflow:auto;padding:18px;border:1px solid var(--df-border-strong);border-radius:14px;background:var(--df-layer);box-shadow:0 20px 60px color-mix(in srgb,var(--df-ink) 18%,transparent)}
.df-confirm h3{margin:0 0 8px;font-size:15px;color:var(--df-ink)}
.df-confirm p{margin:0;color:var(--df-ink-2);font-size:12px;line-height:1.65}
.df-confirm__actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
.df-topology-summary{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:13px}
.df-topology-summary span{padding:8px 10px;border:1px solid var(--df-border);border-radius:9px;background:var(--df-layer-2);color:var(--df-ink-2);font:10px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}
.df-gate-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:14px}
.deepseek-flow-root .df-gate-choice{display:flex;min-height:82px;flex-direction:column;align-items:flex-start;gap:5px;text-align:left;border:1px solid var(--df-border-strong);border-radius:11px;background:var(--df-layer-2);color:var(--df-ink);padding:11px;cursor:pointer}
.deepseek-flow-root .df-gate-choice:hover,.deepseek-flow-root .df-gate-choice:focus-visible{border-color:var(--df-brand);background:color-mix(in srgb,var(--df-brand) 7%,var(--df-layer-2));outline:0}
.df-gate-choice strong{font-size:12px;color:var(--df-brand)}
.df-gate-choice span{font-size:10px;line-height:1.45;color:var(--df-ink-2)}
.df-branch-options{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
.deepseek-flow-root .df-branch-option{min-height:54px;border:1px solid var(--df-border-strong);border-radius:11px;background:var(--df-layer-2);color:var(--df-ink);font-size:14px;font-weight:750;cursor:pointer}
.deepseek-flow-root .df-branch-option:hover:not(:disabled),.deepseek-flow-root .df-branch-option:focus-visible:not(:disabled){border-color:var(--df-brand);color:var(--df-brand);outline:0}
.deepseek-flow-root .df-branch-option:disabled{opacity:.38;cursor:not-allowed;text-decoration:line-through}
.df-import-hidden{display:none}
[data-conversation-scroll][data-deepseek-flow-immersive="true"]{--dsh-composer-height:0px!important;overflow:hidden!important}
[data-conversation-scroll][data-deepseek-flow-immersive="true"]>[data-composer-seat]{display:none!important}
[data-conversation-scroll][data-deepseek-flow-immersive="true"]>:not([data-composer-seat]){flex:1 1 0;min-height:0;height:100%}
[data-conversation-scroll][data-deepseek-flow-immersive="true"] .deepseek-flow-root{height:100%;min-height:0}
.df-livebar{flex:none;display:flex;align-items:center;gap:10px;min-height:36px;padding:6px 12px;border-bottom:1px solid var(--df-border);background:color-mix(in srgb,var(--df-brand) 5%,var(--df-layer));color:var(--df-ink-2);font-size:11px;overflow:hidden}
.df-livebar__meter{display:flex;gap:6px;align-items:center;font-variant-numeric:tabular-nums;white-space:nowrap}
.df-livebar__meter progress{width:clamp(48px,7vw,112px);height:7px;accent-color:var(--df-accent)}
.df-livebar.is-completed progress{accent-color:var(--df-ok)}
.df-livebar.is-failed progress{accent-color:var(--df-err)}
@container (max-width:520px){.df-assistant__head{overflow-x:auto;scrollbar-width:thin}.df-assistant__target,.df-assistant__title{display:none}.df-assistant__head>*{flex-shrink:0}}
@container (max-width:690px){.df-livebar__label{display:none}.df-livebar__meter progress{width:54px}.df-livebar__step{flex:0 1 auto}}
@container (max-width:430px){.df-livebar__meter progress{display:none}.df-livebar{gap:5px;overflow-x:auto}.df-livebar__btn{white-space:nowrap}.df-livebar__step{min-width:55px}}
.df-scores{color:var(--df-ink);overflow-wrap:anywhere}
.df-scores::backdrop{background:color-mix(in srgb,var(--df-bg) 70%,transparent)}
.df-scores ol{padding:0;list-style:none}
.df-scores li{border-top:1px solid var(--df-border);padding:10px 0;font-size:12px}
.df-scores time{display:block;font-size:11px;color:var(--df-ink-2);margin:3px 0}
.df-livebar__dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--df-border-strong)}
.df-livebar.is-running .df-livebar__dot{background:var(--df-accent);animation:df-live-pulse 1.15s ease-in-out infinite}
.df-livebar.is-completed .df-livebar__dot{background:var(--df-ok)}
.df-livebar.is-failed .df-livebar__dot{background:var(--df-err)}
.df-livebar.is-cancelled .df-livebar__dot{background:var(--df-warn)}
.df-livebar__label{flex:none;font-weight:750;color:var(--df-ink);letter-spacing:.02em}
.df-livebar__step{flex:none;max-width:42%;padding:2px 8px;border-radius:999px;font-weight:700;color:var(--df-accent);background:color-mix(in srgb,var(--df-accent) 12%,var(--df-layer-2));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-livebar.is-completed .df-livebar__step{color:var(--df-ok);background:color-mix(in srgb,var(--df-ok) 12%,var(--df-layer-2))}
.df-livebar.is-failed .df-livebar__step{color:var(--df-err);background:color-mix(in srgb,var(--df-err) 12%,var(--df-layer-2))}
.df-livebar.is-cancelled .df-livebar__step{color:var(--df-warn);background:color-mix(in srgb,var(--df-warn) 12%,var(--df-layer-2))}
.df-livebar__note{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-livebar__btn{flex:none;border:1px solid var(--df-border-strong);border-radius:8px;background:var(--df-layer-2);color:var(--df-ink);font-size:11px;padding:3px 8px;cursor:pointer}
.df-livebar__btn:hover,.df-livebar__btn:focus-visible{border-color:var(--df-brand);color:var(--df-brand);outline:0}
@keyframes df-live-pulse{0%,100%{box-shadow:0 0 0 3px color-mix(in srgb,var(--df-accent) 16%,transparent)}50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--df-accent) 32%,transparent)}}
@keyframes df-node-flash{0%,100%{filter:brightness(1);box-shadow:0 0 0 3px color-mix(in srgb,var(--df-accent) 30%,transparent),0 0 18px color-mix(in srgb,var(--df-accent) 22%,transparent)}50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--df-accent) 46%,transparent),0 0 34px color-mix(in srgb,var(--df-accent) 52%,transparent)}}
.df-graph__node.is-run-running .df-node{background:color-mix(in srgb,var(--df-accent) 8%,var(--df-layer));border-color:var(--df-accent);animation:df-node-flash 1.05s ease-in-out infinite}
.df-graph__node.is-run-done .df-node{background:color-mix(in srgb,var(--df-ok) 9%,var(--df-layer));border-color:var(--df-ok);box-shadow:0 0 0 2px color-mix(in srgb,var(--df-ok) 26%,transparent)}
.df-graph__node.is-run-failed .df-node{border-color:var(--df-err);box-shadow:0 0 0 2px color-mix(in srgb,var(--df-err) 28%,transparent)}
.df-graph__node.is-run-skipped .df-node{opacity:.6}
.df-node{position:relative}
.df-node__run{position:absolute;top:8px;right:9px;z-index:2;max-width:96px;padding:2px 7px;border-radius:999px;font-size:9px;font-weight:750;letter-spacing:.03em;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.df-node__run.is-running{color:var(--df-on-brand);background:var(--df-accent)}
.df-node__run.is-done{color:var(--df-ok);background:color-mix(in srgb,var(--df-ok) 16%,var(--df-layer))}
.df-node__run.is-failed{color:var(--df-err);background:color-mix(in srgb,var(--df-err) 16%,var(--df-layer))}
.df-node__run.is-skipped{color:var(--df-warn);background:color-mix(in srgb,var(--df-warn) 16%,var(--df-layer))}
.df-graph__edge.is-run-active{stroke:var(--df-accent);stroke-width:2.6;filter:drop-shadow(0 0 6px color-mix(in srgb,var(--df-accent) 60%,transparent))}
.df-graph__edge.is-run-done{stroke:var(--df-ok)}
.df-graph__edge.is-run-failed{stroke:var(--df-err)}
.df-docitem[data-run-status]{position:relative}
.df-docitem[data-run-status]::after{content:"";position:absolute;right:9px;top:50%;width:7px;height:7px;margin-top:-3.5px;border-radius:50%;background:var(--df-border-strong)}
.df-docitem[data-run-status="running"]::after{background:var(--df-accent);animation:df-live-pulse 1.15s ease-in-out infinite}
.df-docitem[data-run-status="done"]::after{background:var(--df-ok)}
.df-docitem[data-run-status="failed"]::after{background:var(--df-err)}
.df-docitem[data-run-status="skipped"]::after{background:var(--df-warn)}
.df-resident-toggle{display:inline-flex;align-items:center;gap:6px}
.df-resident-toggle__dot{display:flex;align-items:center;padding:2px;flex:none;width:24px;height:14px;border-radius:99px;background:var(--df-ink-2)}
.df-resident-toggle__dot::before{content:"";width:10px;height:10px;border-radius:50%;background:var(--df-layer)}
.df-resident-toggle.is-on{color:var(--df-ink);background:var(--df-layer)}
.df-resident-toggle.is-on .df-resident-toggle__dot{background:var(--df-accent);justify-content:flex-end}
.df-resident-toggle:disabled{opacity:.55;cursor:default}
.df-resident-dialog p+p{margin-top:10px}
@container (max-width:620px){
.df-inspector:not(.is-collapsed),.df-docrail:not(.is-collapsed){position:relative;z-index:6;width:min(90cqw,380px);box-shadow:0 8px 32px color-mix(in srgb,var(--df-ink) 14%,transparent)}
.df-inspector:not(.is-collapsed){justify-self:end}
.df-docrail:not(.is-collapsed){justify-self:start}
}
@media(prefers-reduced-motion:reduce){.df-graph__node.is-run-running .df-node,.df-livebar.is-running .df-livebar__dot,.df-docitem[data-run-status="running"]::after{animation:none}}
@media(max-width:1180px){.df-assistant__target{max-width:120px}}
@media(max-width:760px){.df-toolbar{padding:7px}.df-livebar{padding:5px 8px;gap:6px}.df-livebar:not([data-df-live=idle]) .df-livebar__note{display:none}.df-livebar__step{max-width:52%}.df-assistant__head{padding:7px;overflow-x:auto}.df-assistant__target{display:none}.df-assistant__body{grid-template-columns:1fr;overflow:auto;overscroll-behavior:contain}.df-assistant__control{min-height:150px}.df-findings{height:auto;min-height:80px}.df-assistant__preview{display:flex;min-height:210px}.df-assistant__head .df-btn{padding:4px 6px}.df-assistant__title{display:none}.df-topology-apply{right:10px;bottom:10px}.df-topology-summary{grid-template-columns:1fr}}
/* Public Workflow Hub */
.df-viewswitch{display:inline-flex;align-items:center;gap:2px;padding:2px;border:1px solid var(--df-border-strong);border-radius:9px;background:var(--df-layer-2);flex:none}
.df-viewswitch__btn{appearance:none;border:0;border-radius:6px;background:transparent;color:var(--df-ink-2);padding:4px 10px;font-size:12px;line-height:18px;font-weight:650;white-space:nowrap;min-height:25px;transform:none}
.df-viewswitch__btn:hover{color:var(--df-ink);transform:none}
.df-viewswitch__btn[aria-pressed=true]{background:var(--df-layer);color:var(--df-accent);box-shadow:0 1px 3px color-mix(in srgb,var(--df-ink) 12%,transparent)}
.df-viewswitch__btn:disabled{opacity:.5;cursor:default}
.df-studio.is-hub{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
.df-hub-view{grid-column:1/-1;min-width:0;min-height:0;height:100%;display:flex;overflow:hidden;outline:0;background:var(--df-bg);container-type:inline-size}
.df-hub-view[hidden]{display:none}
.df-hub-modal{position:relative;display:flex;flex-direction:column;flex:1;width:100%;height:100%;min-height:0;min-width:0;box-sizing:border-box}
.df-hub-head{display:flex;align-items:flex-start;gap:16px;padding:20px 24px 14px;border-bottom:1px solid var(--df-border);background:linear-gradient(135deg,color-mix(in srgb,var(--df-accent) 8%,var(--df-layer)),var(--df-layer) 62%);flex:none}
.df-hub-heading{min-width:0;flex:1}
.df-hub-kicker{font-size:10px;letter-spacing:.14em;font-weight:750;color:var(--df-accent)}
.df-hub-title{margin:4px 0 2px;font-size:22px;line-height:1.25;font-weight:750;letter-spacing:-.01em}
.df-hub-sub{margin:0;color:var(--df-ink-2);font-size:12px;line-height:1.55;max-width:780px}
.df-hub-head-actions{display:flex;align-items:center;gap:12px;margin-left:auto;flex:none}
.df-hub-repo-link{color:var(--df-accent);font-size:12px;font-weight:650;text-decoration:none;white-space:nowrap}
.df-hub-repo-link:hover{text-decoration:underline}
.df-hub-tabs{display:flex;gap:4px;padding:0 24px;border-bottom:1px solid var(--df-border);background:var(--df-layer);flex:none}
.df-hub-tab{appearance:none;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--df-ink-2);padding:10px 12px 9px;font-size:12.5px;font-weight:600;margin-bottom:-1px;transform:none}
.df-hub-tab:hover{color:var(--df-ink);transform:none}
.df-hub-tab.is-active{color:var(--df-accent);border-bottom-color:var(--df-accent)}
.df-hub-tab:disabled{opacity:.55}
.df-hub-body{flex:1;min-height:0;overflow:auto;padding:18px 24px 22px;background:var(--df-bg);overscroll-behavior:contain}
.df-hub-pane{display:flex;flex-direction:column;gap:14px;min-height:100%}
.df-hub-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.df-hub-search{flex:1 1 260px;min-width:190px}
.df-hub-search input{width:100%}
.df-hub-sort{display:flex;align-items:center;gap:6px;color:var(--df-ink-2);font-size:11.5px;white-space:nowrap;flex:none}
.df-hub-sort label{font-weight:600}
.df-hub-view input[type="text"],.df-hub-view input[type="search"],.df-hub-view select,.df-hub-view textarea{box-sizing:border-box;border:1px solid var(--df-border-strong);border-radius:8px;background:var(--df-layer);color:var(--df-ink);padding:7px 9px;outline:0;min-height:34px}
.df-hub-view input[type="text"]:focus,.df-hub-view input[type="search"]:focus,.df-hub-view select:focus,.df-hub-view textarea:focus{border-color:var(--df-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--df-accent) 16%,transparent)}
.df-hub-view input::placeholder,.df-hub-view textarea::placeholder{color:color-mix(in srgb,var(--df-ink-2) 72%,transparent)}
.df-hub-view select:disabled,.df-hub-view input:disabled,.df-hub-view textarea:disabled{opacity:.6;cursor:default}
.df-hub-toolbar select{max-width:180px}
.df-hub-count{color:var(--df-ink-2);font-size:11.5px;margin-left:auto;white-space:nowrap}
.df-hub-refresh{min-height:32px;padding:5px 9px;font-size:12px}
.df-hub-browse{display:grid;grid-template-columns:300px minmax(0,1fr);gap:18px;align-items:start;min-height:0;flex:1}
.df-hub-list{display:flex;flex-direction:column;gap:8px;min-width:0}
.df-hub-card{display:flex;flex-direction:column;align-items:stretch;gap:6px;text-align:left;border:1px solid var(--df-border);background:var(--df-layer);border-radius:12px;padding:12px 13px;color:var(--df-ink);cursor:pointer;transition:border-color .15s ease,box-shadow .15s ease,background .15s ease;min-width:0}
.df-hub-card:hover{border-color:var(--df-border-strong);background:var(--df-layer-2);transform:none}
.df-hub-card.is-selected{border-color:var(--df-accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--df-accent) 18%,transparent);background:var(--df-layer)}
.df-hub-card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
.df-hub-card-name{font-size:13.5px;line-height:1.35;font-weight:700;overflow-wrap:anywhere}
.df-hub-card-desc{margin:0;color:var(--df-ink-2);font-size:11.5px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.df-hub-card-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:var(--df-ink-2);font-size:10.5px}
.df-hub-card-meta span:not(:last-child)::after{content:"·";margin-left:8px;opacity:.55}
.df-hub-downloads{display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border:1px solid color-mix(in srgb,var(--df-accent) 24%,var(--df-border));border-radius:999px;background:color-mix(in srgb,var(--df-accent) 8%,var(--df-layer));color:var(--df-accent);font-size:10px;line-height:1.3;font-weight:700;white-space:nowrap;flex:none;font-variant-numeric:tabular-nums}
.df-hub-download-icon{display:block;flex:none}
.df-hub-tags{display:flex;gap:5px;flex-wrap:wrap}
.df-hub-tag{font-size:10px;line-height:1.2;padding:3px 7px;border-radius:999px;background:var(--df-layer-2);border:1px solid var(--df-border);color:var(--df-ink-2);white-space:nowrap}
.df-hub-badge{font-size:10px;line-height:1.2;padding:4px 7px;border-radius:999px;white-space:nowrap;font-weight:700;flex:none;border:1px solid transparent}
.df-hub-badge.is-installed{color:var(--df-ok);background:color-mix(in srgb,var(--df-ok) 12%,var(--df-layer));border-color:color-mix(in srgb,var(--df-ok) 32%,var(--df-border))}
.df-hub-badge.is-update{color:var(--df-accent);background:color-mix(in srgb,var(--df-accent) 11%,var(--df-layer));border-color:color-mix(in srgb,var(--df-accent) 34%,var(--df-border))}
.df-hub-list-empty{display:flex;flex-direction:column;gap:5px;padding:24px 14px;border:1px dashed var(--df-border-strong);border-radius:12px;color:var(--df-ink-2);font-size:12px;text-align:center}
.df-hub-list-empty strong{color:var(--df-ink)}
.df-hub-fuzzy-hint{font-size:11px;line-height:1.5;color:var(--df-ink-2);padding-top:2px}
.df-hub-detail{border:1px solid var(--df-border);border-radius:14px;background:var(--df-layer);padding:18px;min-width:0;min-height:300px}
.df-hub-detail-empty{display:grid;place-items:center;min-height:260px;color:var(--df-ink-2);font-size:12px}
.df-hub-detail-inner{display:flex;flex-direction:column;gap:12px;min-width:0}
.df-hub-detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.df-hub-detail-title{margin:0;font-size:20px;line-height:1.3;font-weight:750;overflow-wrap:anywhere}
.df-hub-detail-by{color:var(--df-ink-2);font-size:11.5px;margin-top:3px}
.df-hub-version-picker{display:flex;align-items:center;gap:6px;color:var(--df-ink-2);font-size:11px;flex:none}
.df-hub-version-picker select{max-width:190px;min-height:30px;padding:4px 7px;font-size:11.5px}
.df-hub-detail-desc{margin:0;color:var(--df-ink-2);font-size:12.5px;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere}
.df-hub-metas{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:8px}
.df-hub-metas>div{display:flex;flex-direction:column;gap:3px;padding:8px 9px;border:1px solid var(--df-border);border-radius:9px;background:var(--df-layer-2);min-width:0}
.df-hub-metas span{font-size:10px;color:var(--df-ink-2);line-height:1.3}
.df-hub-metas strong{font-size:11.5px;font-weight:650;line-height:1.4;overflow-wrap:anywhere}
.df-hub-meta-downloads strong{font-variant-numeric:tabular-nums}
.df-hub-banner{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:10px 12px;border-radius:10px;border:1px solid var(--df-border);background:var(--df-layer-2);font-size:12px;line-height:1.55;flex-wrap:wrap;min-width:0;overflow-wrap:anywhere}
.df-hub-banner>div{min-width:0;flex:1}
.df-hub-banner p{margin:3px 0 0}
.df-hub-banner.is-warn{border-color:color-mix(in srgb,var(--df-warn) 38%,var(--df-border));background:color-mix(in srgb,var(--df-warn) 8%,var(--df-layer));color:var(--df-ink)}
.df-hub-banner.is-error{border-color:color-mix(in srgb,var(--df-err) 42%,var(--df-border));background:color-mix(in srgb,var(--df-err) 8%,var(--df-layer));color:var(--df-ink)}
.df-hub-banner.is-ok{border-color:color-mix(in srgb,var(--df-ok) 42%,var(--df-border));background:color-mix(in srgb,var(--df-ok) 9%,var(--df-layer));color:var(--df-ink)}
.df-hub-link{appearance:none;border:0;border-radius:0;background:transparent;color:var(--df-accent);font-weight:650;font-size:12px;padding:0;text-decoration:underline;white-space:nowrap;transform:none}
.df-hub-link:hover{transform:none}
.df-hub-link:disabled{opacity:.55}
.df-hub-state{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:40px 16px;min-height:240px;color:var(--df-ink-2);flex:1}
.df-hub-state h3{margin:0;color:var(--df-ink);font-size:16px;font-weight:700}
.df-hub-state p{margin:0;max-width:480px;font-size:12px;line-height:1.6}
.df-hub-state .df-btn{margin-top:6px}
.df-hub-state-error h3{color:var(--df-err)}
.df-hub-inline-state{display:flex;align-items:center;gap:8px;padding:14px 0;color:var(--df-ink-2);font-size:12px}
.df-hub-spinner{width:14px;height:14px;border-radius:50%;border:2px solid color-mix(in srgb,var(--df-accent) 25%,var(--df-border));border-top-color:var(--df-accent);display:inline-block;animation:df-hub-spin .8s linear infinite;flex:none}
@keyframes df-hub-spin{to{transform:rotate(360deg)}}
.df-hub-preview{display:flex;flex-direction:column;gap:12px;min-width:0}
.df-hub-install-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding-top:2px}
.df-hub-install{min-height:36px;padding:8px 16px;font-size:12.5px}
.df-hub-compat{font-size:11.5px;color:var(--df-ink-2)}
.df-hub-hash{display:flex;align-items:baseline;gap:8px;font-size:10.5px;color:var(--df-ink-2);flex-wrap:wrap;min-width:0}
.df-hub-hash code{font:10.5px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;word-break:break-all;background:var(--df-layer-2);border:1px solid var(--df-border);border-radius:5px;padding:2px 6px;color:var(--df-ink);user-select:all}
.df-hub-install-note{margin:0;color:var(--df-ink-2);font-size:11px;line-height:1.55}
.df-hub-readme-wrap{border-top:1px solid var(--df-border);padding-top:12px;margin-top:2px;min-width:0}
.df-hub-readme-wrap h4{margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.03em;color:var(--df-ink-2)}
.df-hub-readme{margin:0;padding:12px;border:1px solid var(--df-border);border-radius:10px;background:var(--df-layer-2);white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.65 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;max-height:360px;overflow:auto;color:var(--df-ink)}
.df-hub-warnings{margin:4px 0 0;padding-left:18px;font-size:11px;line-height:1.55}
.df-hub-foot{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:9px 24px;border-top:1px solid var(--df-border);background:var(--df-layer);color:var(--df-ink-2);font-size:10.5px;line-height:1.45;flex:none}
.df-hub-version{white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.df-hub-confirm-layer{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:24px;background:color-mix(in srgb,var(--df-bg) 72%,transparent);backdrop-filter:blur(3px)}
.df-hub-confirm{width:min(440px,100%);background:var(--df-layer);border:1px solid var(--df-border-strong);border-radius:14px;padding:20px;box-shadow:0 18px 48px color-mix(in srgb,var(--df-ink) 22%,transparent);color:var(--df-ink)}
.df-hub-confirm-title{margin:0 0 8px;font-size:16px;font-weight:700}
.df-hub-confirm-body{margin:0;color:var(--df-ink-2);font-size:12px;line-height:1.65;overflow-wrap:anywhere}
.df-hub-confirm-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:16px}
.df-hub-upload-intro h3{margin:0 0 6px;font-size:16px;font-weight:700}
.df-hub-upload-intro p{margin:0 0 10px;color:var(--df-ink-2);font-size:12px;line-height:1.65}
.df-hub-form{display:flex;flex-direction:column;gap:12px;min-width:0}
.df-hub-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.df-hub-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.df-hub-field{display:flex;flex-direction:column;gap:5px;min-width:0}
.df-hub-field>label{font-size:11.5px;font-weight:650;color:var(--df-ink)}
.df-hub-field>small{color:var(--df-ink-2);font-size:10.5px;line-height:1.45}
.df-hub-field textarea{resize:vertical;min-height:60px;line-height:1.55}
.df-hub-prep-summary{align-self:flex-start;font-size:11px;color:var(--df-ink-2);border:1px solid var(--df-border);background:var(--df-layer);border-radius:999px;padding:4px 9px}
.df-hub-login-hint{margin:0;font-size:11px;color:var(--df-ink-2);line-height:1.6}
.df-hub-consent{display:flex;gap:9px;align-items:flex-start;padding:11px 12px;border:1px solid var(--df-border-strong);border-radius:10px;background:var(--df-layer);font-size:12px;line-height:1.6;cursor:pointer}
.df-hub-consent input[type="checkbox"]{margin:3px 0 0;flex:none;accent-color:var(--df-brand);width:14px;height:14px}
.df-hub-form-actions{display:flex;justify-content:flex-end;padding-top:2px}
.df-hub-success{max-width:680px;width:100%;margin:24px auto;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;padding:24px;border:1px solid var(--df-border);border-radius:16px;background:var(--df-layer)}
.df-hub-success-mark{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;font-size:22px;font-weight:700;color:var(--df-ok);background:color-mix(in srgb,var(--df-ok) 13%,var(--df-layer));border:1px solid color-mix(in srgb,var(--df-ok) 34%,var(--df-border))}
.df-hub-success h3{margin:0;font-size:20px;font-weight:750}
.df-hub-success p{margin:0;font-size:12px;line-height:1.65;overflow-wrap:anywhere}
.df-hub-muted{color:var(--df-ink-2)!important;font-size:11.5px!important;max-width:540px}
.df-hub-success-actions{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:8px}
.df-hub-view a.df-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;line-height:1.4}
.df-hub-view a.df-btn:hover{transform:translateY(-1px)}
.df-hub-sub-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
.df-hub-sub-head h3{margin:0 0 4px;font-size:16px;font-weight:700}
.df-hub-sub-head p{margin:0;color:var(--df-ink-2);font-size:12px;line-height:1.6}
.df-hub-sub-list{display:flex;flex-direction:column;gap:10px}
.df-hub-sub-card{border:1px solid var(--df-border);background:var(--df-layer);border-radius:12px;padding:14px 15px;display:flex;flex-direction:column;gap:8px;min-width:0}
.df-hub-sub-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap}
.df-hub-sub-top h4{margin:0 0 2px;font-size:14px;font-weight:700;overflow-wrap:anywhere}
.df-hub-sub-id{font-size:11px;color:var(--df-ink-2);overflow-wrap:anywhere}
.df-hub-status{font-size:10.5px;line-height:1.2;padding:4px 9px;border-radius:999px;font-weight:700;white-space:nowrap;border:1px solid var(--df-border);background:var(--df-layer-2);color:var(--df-ink-2)}
.df-hub-status.is-merged{color:var(--df-ok);background:color-mix(in srgb,var(--df-ok) 11%,var(--df-layer));border-color:color-mix(in srgb,var(--df-ok) 34%,var(--df-border))}
.df-hub-status.is-pending,.df-hub-status.is-draft{color:var(--df-accent);background:color-mix(in srgb,var(--df-accent) 10%,var(--df-layer));border-color:color-mix(in srgb,var(--df-accent) 32%,var(--df-border))}
.df-hub-status.is-closed{color:var(--df-err);background:color-mix(in srgb,var(--df-err) 9%,var(--df-layer));border-color:color-mix(in srgb,var(--df-err) 32%,var(--df-border))}
.df-hub-sub-meta{display:flex;gap:14px;flex-wrap:wrap;font-size:11px;color:var(--df-ink-2)}
.df-hub-sub-note{margin:0;font-size:12px;color:var(--df-ink-2);line-height:1.55}
.df-hub-sub-actions{display:flex;gap:8px;flex-wrap:wrap}
.df-hub-review-note{margin:0;font-size:11px;color:var(--df-ink-2);line-height:1.55}
.df-hub-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.df-hub-view button:focus-visible,.df-hub-view a:focus-visible,.df-hub-view input:focus-visible,.df-hub-view select:focus-visible,.df-hub-view textarea:focus-visible{outline:2px solid var(--df-accent);outline-offset:2px}
@media(max-width:800px){
.df-hub-head{padding:14px 14px 10px;flex-wrap:wrap;gap:8px 12px}
.df-hub-tabs{padding:0 10px}
.df-hub-body{padding:12px 14px 16px}
.df-hub-browse{grid-template-columns:1fr}
.df-hub-list{max-height:230px;overflow:auto;padding-right:2px}
.df-hub-grid-2,.df-hub-grid-3{grid-template-columns:1fr}
.df-hub-count{margin-left:0}
.df-hub-foot{padding:8px 14px;flex-wrap:wrap;gap:3px 12px}
.df-hub-title{font-size:19px}
.df-hub-sub-head{align-items:stretch}
.df-hub-version-picker{width:100%;justify-content:space-between}
.df-hub-version-picker select{max-width:none;flex:1}
}
@media(prefers-reduced-motion:reduce){.df-hub-spinner{animation:none}}
`;
