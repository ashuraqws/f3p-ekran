function element(tag, css, content) {
  const node = document.createElement(tag);
  Object.assign(node.style, css);
  if (content) node.textContent = content;
  return node;
}

export function slideStyle(style, template) {
  const { bg, accent, text, radius, align, textPos } = style || {};
  const color = (value, fallback) => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
  return {
    bg: color(bg, '#0f2a5c'),
    accent: color(accent, '#d62828'),
    text: color(text, '#ffffff'),
    radius: Number.isFinite(radius) ? Math.max(0, Math.min(48, radius)) : 16,
    align: ['sol', 'orta', 'sag'].includes(align) ? align : 'orta',
    textPos: ['ust', 'alt'].includes(textPos) ? textPos : (['bant', 'tamekran'].includes(template) ? 'alt' : 'ust'),
  };
}

export function render(slide, mediaUrl) {
  const { template, title, body } = slide;
  const { bg, accent, text, radius, align, textPos } = slideStyle(slide.style, template);
  const top = textPos === 'ust';
  const round = radius + 'px';
  const horizontal = { sol: 'flex-start', orta: 'center', sag: 'flex-end' }[align];
  const crop = { sol: 'left center', orta: 'center', sag: 'right center' }[align];
  const stage = element('article', {
    width: '1920px', height: '1080px', position: 'relative', overflow: 'hidden',
    background: bg, color: text, fontFamily: '"Segoe UI", system-ui, sans-serif',
    display: 'flex', boxSizing: 'border-box',
  });
  const copy = element('div', {
    display: 'grid', gap: '12px', maxWidth: '100%', overflowWrap: 'anywhere', minWidth: '0',
  });
  const side = template === 'yanyana';
  const announcement = template === 'duyuru';
  const announcementTitleSize = title?.length > 300 ? '28px' : title?.length > 120 ? '38px' : title?.length > 64 ? '50px' : title?.length > 36 ? '72px' : '100px';
  if (title) copy.append(element('h1', {
    margin: '0', fontWeight: '800', lineHeight: '1.06', whiteSpace: 'pre-line',
    fontSize: announcement ? announcementTitleSize : side ? (title.length > 300 ? '24px' : title.length > 120 ? '32px' : title.length > 64 ? '42px' : '62px') : '57px',
  }, title));
  if (body) copy.append(element('p', {
    margin: '0', fontSize: announcement ? (body.length > 600 ? '24px' : body.length > 200 ? '34px' : '54px')
      : side ? (body.length > 600 ? '20px' : body.length > 260 ? '26px' : '39px') : '32px',
    lineHeight: '1.23', whiteSpace: 'pre-line',
    ...(announcement ? {} : {
      display: '-webkit-box', WebkitBoxOrient: 'vertical',
      WebkitLineClamp: template === 'bant' || template === 'kutu' ? '8' : '16', overflow: 'hidden',
    }),
  }, body));

  if (template === 'duyuru') {
    const verticalPadding = 100;
    const textAlign = { sol: 'left', orta: 'center', sag: 'right' }[align];
    Object.assign(stage.style, {
      flexDirection: 'column', padding: verticalPadding + 'px 130px', alignItems: horizontal,
      justifyContent: top ? 'flex-start' : 'flex-end',
    });
    Object.assign(copy.style, {
      background: bg, borderLeft: '18px solid ' + accent, borderRadius: round,
      boxSizing: 'border-box', flexShrink: '0', padding: '40px 50px', textAlign,
      transformOrigin: textAlign + (top ? ' top' : ' bottom'),
    });
    stage.append(copy);
    const fitCopy = new ResizeObserver(() => {
      fitCopy.disconnect();
      const availableHeight = stage.clientHeight - 2 * verticalPadding;
      if (availableHeight > 0 && copy.offsetHeight > availableHeight) {
        copy.style.transform = 'scale(' + availableHeight / copy.offsetHeight + ')';
      }
    });
    fitCopy.observe(copy);
    return stage;
  }

  const frame = element('div', {
    minHeight: '0', minWidth: '0', overflow: 'hidden', boxSizing: 'border-box',
    background: 'rgba(0,0,0,.2)', borderRadius: round,
  });
  if (mediaUrl) {
    const video = slide.media_type === 'video';
    const media = element(video ? 'video' : 'img', {
      width: '100%', height: '100%', display: 'block', objectFit: 'cover', objectPosition: crop,
    });
    if (video) {
      media.muted = media.defaultMuted = media.playsInline = media.autoplay = true;
      media.setAttribute('muted', '');
    } else {
      media.alt = '';
    }
    media.src = mediaUrl;
    frame.append(media);
  }

  if (template === 'tamekran') {
    Object.assign(frame.style, { position: 'absolute', inset: '0', borderRadius: '0' });
    stage.append(frame);
    if (copy.childElementCount) {
      Object.assign(copy.style, {
        position: 'absolute', [top ? 'top' : 'bottom']: '60px', left: '75px', right: '75px',
        padding: '27px 38px', borderLeft: '16px solid ' + accent, borderRadius: round,
        background: 'rgba(255,255,255,.88)', color: '#14213d',
      });
      stage.append(copy);
    }
    return stage;
  }

  if (template === 'yanyana') {
    Object.assign(stage.style, {
      padding: '85px', gap: '65px', alignItems: 'stretch',
      flexDirection: align === 'sag' ? 'row-reverse' : 'row',
    });
    Object.assign(frame.style, { flex: align === 'orta' ? '1 1 50%' : '1 1 55%', border: '10px solid ' + accent });
    Object.assign(copy.style, {
      flex: '1 1 45%', alignContent: top ? 'start' : 'end', padding: '35px 0',
    });
    stage.append(frame, copy);
    return stage;
  }

  const band = template === 'bant';
  Object.assign(stage.style, {
    flexDirection: 'column', alignItems: band ? 'stretch' : horizontal,
    gap: '20px', padding: band ? '36px 0' : '48px 90px',
  });
  Object.assign(frame.style, {
    flex: '1 1 0', width: band ? '100%' : '82%',
    ...(band ? { borderBlock: '16px solid ' + accent, borderRadius: '0' } : { border: '12px solid ' + accent }),
  });
  Object.assign(copy.style, { paddingInline: band ? '75px' : '0', width: band ? '100%' : '82%' });
  if (copy.childElementCount) stage.append(...(top ? [copy, frame] : [frame, copy]));
  else stage.append(frame);
  return stage;
}
