export type FormField = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

export const FIELD_ALIASES: Record<string, string[]> = {
  nome: ['nome', 'name'],
  email: ['email', 'e mail', 'correio'],
  telefone: ['telefone', 'whatsapp', 'celular', 'fone', 'phone'],
  assunto: ['assunto', 'subject', 'tema', 'titulo'],
  mensagem: ['mensagem', 'message', 'descricao', 'observacao', 'texto', 'conteudo'],
};

export const KNOWN_DOMAINS = [
  'gmail.com',
  'gmail.com.br',
  'hotmail.com',
  'hotmail.com.br',
  'outlook.com',
  'outlook.com.br',
  'yahoo.com',
  'yahoo.com.br',
  'icloud.com',
  'live.com',
  'uol.com.br',
  'bol.com.br',
  'ifce.edu.br',
  'aluno.ifce.edu.br',
];

export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s@.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseEmail(raw: string): string {
  let value = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(g[\s-]*mail|jimel|je[\s-]*mail|dimel|dimeu|dimew|gimeu|gemail)\b/gi, 'gmail')
    .replace(/\b(hot[\s-]*mail|rot[\s-]*mail)\b/gi, 'hotmail')
    .replace(/\b(out[\s-]*look|aut[\s-]*look)\b/gi, 'outlook')
    .replace(/\b(i[\s-]*cloud|aiclaud)\b/gi, 'icloud')
    .replace(/\s+a\s+roba\s+/gi, '@')
    .replace(/^a\s+roba\s+/gi, '@')
    .replace(/\s*arroba\s*/gi, '@')
    .replace(/\s+at\s+/gi, '@')
    .replace(/\s+ponto\s+com\s+ponto\s+br\b/gi, '.com.br')
    .replace(/\s+ponto\s+com\s+br\b/gi, '.com.br')
    .replace(/\s+ponto\s+edu\s+br\b/gi, '.edu.br')
    .replace(/\s+ponto\s+com\b/gi, '.com')
    .replace(/\s+ponto\s+br\b/gi, '.br')
    .replace(/\s+ponto\s+/gi, '.')
    .replace(/\s+dot\s+/gi, '.')
    .replace(/\s*@\s*/g, '@')
    .replace(/\s*\.\s*/g, '.')
    .replace(/\s+/g, '')
    .replace(/\.{2,}/g, '.')
    .trim();

  for (const base of ['gmail', 'hotmail', 'outlook', 'yahoo', 'icloud']) {
    const noDot = new RegExp(`([a-z0-9._-]+)${base}$`, 'i');
    if (noDot.test(value) && !value.includes('@')) {
      value = value.replace(noDot, `$1@${base}.com`);
    }
    if (value === base || value === `@${base}`) {
      value = `@${base}.com`;
    }
  }

  if (!value.includes('@')) {
    for (const domain of KNOWN_DOMAINS) {
      if (value.endsWith(domain) && value.length > domain.length) {
        value = `${value.slice(0, value.length - domain.length)}@${domain}`;
        break;
      }
    }
  }

  return value;
}

export function resolveFieldValue(
  fieldKey: string,
  rawValue: string,
  currentValue: string
): string {
  const trimmed = rawValue.trim();

  if (fieldKey === 'email') {
    const parsed = parseEmail(trimmed);
    const isSuffixOnly =
      parsed.startsWith('@') || KNOWN_DOMAINS.some((domain: string) => parsed.startsWith(domain));

    if (isSuffixOnly && currentValue && !currentValue.includes('@')) {
      const user = parseEmail(currentValue);
      const suffix = parsed.startsWith('@') ? parsed : `@${parsed}`;
      return `${user}${suffix}`;
    }
    return parsed;
  }

  if (fieldKey === 'telefone') {
    return trimmed.replace(/\D/g, '') || trimmed;
  }

  return trimmed;
}

export function setReactFieldValue(el: FormField, value: string): void {
  if (typeof window === 'undefined') return;

  if (el instanceof HTMLSelectElement) {
    const target = normalizar(value);
    const option = Array.from(el.options).find((opt: HTMLOptionElement) => {
      const text = normalizar(opt.textContent || '');
      const val = normalizar(opt.value);
      return text.includes(target) || val.includes(target);
    });
    if (option) {
      el.value = option.value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    el.focus();
    return;
  }

  const proto =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;

  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.focus();
}

export function getEditableFields(): FormField[] {
  if (typeof document === 'undefined') return [];

  return Array.from(document.querySelectorAll<FormField>('input, textarea, select')).filter(
    (el: FormField) => {
      if (el.disabled) return false;
      if ('readOnly' in el && el.readOnly) return false;
      if (
        el instanceof HTMLInputElement &&
        ['hidden', 'submit', 'button', 'reset', 'checkbox', 'radio'].includes(el.type)
      ) {
        return false;
      }
      return true;
    }
  );
}

export function getFieldLabel(el: FormField, fallback: string): string {
  if (typeof document === 'undefined') return fallback;

  if (el.id) {
    const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    const clean = label?.textContent?.replace(/[:*]/g, '').trim();
    if (clean) return clean;
  }
  const parentLabel = el.closest('label')?.textContent?.replace(/[:*]/g, '').trim();
  return parentLabel || el.getAttribute('aria-label') || el.name || fallback;
}

export function findFieldByKey(rawField: string): { field: FormField | null; canonical: string } {
  const fieldNorm = normalizar(rawField);
  let canonical = fieldNorm;
  let searchTerms = [fieldNorm];

  for (const [key, aliases] of Object.entries(FIELD_ALIASES)) {
    if (fieldNorm === key || aliases.includes(fieldNorm)) {
      canonical = key;
      searchTerms = [key, ...aliases];
      break;
    }
  }

  const field =
    getEditableFields().find((el: FormField) => {
      const labelEl =
        typeof document !== 'undefined'
          ? el.id
            ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)
            : el.closest('label')
          : null;

      const descriptors = normalizar([
        el.id,
        el.name,
        labelEl?.textContent || '',
        'placeholder' in el ? el.placeholder : '',
        el.getAttribute('aria-label') || '',
      ].join(' '));

      return searchTerms.some((term: string) => term && descriptors.includes(term));
    }) || null;

  return { field, canonical };
}

export function fillFieldByName(rawField: string, rawValue: string): { ok: boolean; label: string } {
  const { field, canonical } = findFieldByKey(rawField);
  if (!field) {
    return { ok: false, label: rawField };
  }

  const currentVal = 'value' in field ? field.value : '';
  const finalVal = resolveFieldValue(canonical, rawValue, currentVal);
  setReactFieldValue(field, finalVal);

  return {
    ok: true,
    label: getFieldLabel(field, rawField),
  };
}

export function clickButtonByText(rawTarget: string): string | null {
  if (typeof document === 'undefined') return null;

  const target = normalizar(rawTarget);
  if (!target) return null;

  const buttons = Array.from(
    document.querySelectorAll<HTMLElement>('button, [role="button"], input[type="submit"]')
  ).filter((el: HTMLElement) => !el.closest('aside[data-voice-widget="true"]'));

  const match = buttons.find((el: HTMLElement) => {
    const text = normalizar(
      el instanceof HTMLInputElement
        ? el.value
        : el.textContent || el.getAttribute('aria-label') || ''
    );
    return text.length > 0 && text.includes(target);
  });

  if (!match) return null;

  match.scrollIntoView({ behavior: 'smooth', block: 'center' });
  match.focus();
  match.click();

  return (
    (match instanceof HTMLInputElement ? match.value : match.textContent)?.trim() || rawTarget
  );
}