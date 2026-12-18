'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Mic, MicOff, Volume2, VolumeX, Check, X, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  normalizar,
  findFieldByKey,
  fillFieldByName,
  clickButtonByText,
} from '@/lib/voice-commands';

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

const SILENCE_DEBOUNCE_MS = 1100;

export default function VoiceWidget() {
  const router = useRouter();
  const pathname = usePathname();

  const [painelAberto, setPainelAberto] = useState(false);
  const [bloquearHover, setBloquearHover] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [vozAtiva, setVozAtiva] = useState(true);
  const [transcricao, setTranscricao] = useState('');
  const [ultimaFala, setUltimaFala] = useState('');
  const [feedback, setFeedback] = useState('');
  const [hasEmailField, setHasEmailField] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);

  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const gravandoRef = useRef(false);
  const debounceRef = useRef<number | null>(null);
  const bufferRef = useRef('');
  const speechSeqRef = useRef(0);
  const processRef = useRef<((rawSpeech: string) => void) | null>(null);

  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (feedback) {
      setFeedback('');
    }
  }

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      setHasEmailField(Boolean(findFieldByKey('email').field));
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [pathname, painelAberto]);

  const limparDebounce = useCallback(() => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  }, []);

  const falar = useCallback(
    (mensagem: string) => {
      setFeedback(mensagem);
      if (!vozAtiva || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }

      speechSeqRef.current += 1;
      const seq = speechSeqRef.current;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(mensagem);
      utterance.lang = 'pt-BR';
      utterance.rate = 0.95;
      utterance.pitch = 1;

      utterance.onstart = () => {
        if (seq !== speechSeqRef.current) {
          window.speechSynthesis.cancel();
        }
      };

      window.speechSynthesis.speak(utterance);
    },
    [vozAtiva]
  );

  const encerrarEscuta = useCallback(() => {
    limparDebounce();
    gravandoRef.current = false;
    setGravando(false);
    try {
      recRef.current?.stop();
    } catch {
      // Ignora encerramento duplicado
    }
  }, [limparDebounce]);

  const fecharPainel = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      encerrarEscuta();
      speechSeqRef.current += 1;
      setFeedback('');
      setTranscricao('');
      setUltimaFala('');
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setPainelAberto(false);
      setBloquearHover(true);
    },
    [encerrarEscuta]
  );

  const aplicarTranscricaoNoCampo = useCallback(
    (campoAlvo: 'email' | 'nome' | 'assunto' | 'mensagem') => {
      const origem = (transcricao || ultimaFala).trim();
      if (!origem) return;

      const semPrefixo = origem
        .replace(/^(e-?mail|email|nome|assunto|mensagem|preencher|digitar|escrever)\s+/i, '')
        .trim();

      const textoParaCampo = semPrefixo || origem;
      const result = fillFieldByName(campoAlvo, textoParaCampo);

      if (result.ok) {
        setUltimaFala('');
        falar(`${result.label} atualizado com a transcrição.`);
      } else {
        falar(`Campo de ${campoAlvo} não encontrado nesta tela.`);
      }
    },
    [transcricao, ultimaFala, falar]
  );

  const processarComando = useCallback(
    (rawSpeech: string) => {
      const original = rawSpeech.trim();
      if (!original) return;

      setUltimaFala(original);
      const norm = normalizar(original);

      const navegar = (rota: string, nomeTela: string) => {
        if (pathname === rota) {
          falar(`Você já está na tela ${nomeTela}.`);
          return;
        }
        falar(`Abrindo ${nomeTela}.`);
        router.push(rota);
      };

      const rotaAlvo = norm
        .replace(/^(ir para|abrir|ir|mostrar|acessar|tela de|tela|pagina de|pagina|va para)\s+/g, '')
        .trim();

      if (rotaAlvo === 'inicio' || rotaAlvo === 'home' || rotaAlvo === 'principal') {
        navegar('/', 'Início');
        return;
      }

      if (rotaAlvo === 'sobre') {
        navegar('/sobre', 'Sobre');
        return;
      }

      if (rotaAlvo === 'contato' || rotaAlvo === 'fale conosco') {
        navegar('/contato', 'Contato');
        return;
      }

      if (norm === 'enviar' || norm === 'enviar formulario' || norm === 'submeter') {
        const clicked = clickButtonByText('enviar');
        falar(clicked ? 'Enviando formulário.' : 'Botão enviar não encontrado nesta tela.');
        return;
      }

      if (norm.startsWith('clicar ')) {
        const target = norm.replace(/^clicar\s+(em|no|na|no botao)?\s*/i, '').trim();
        const clicked = clickButtonByText(target);
        falar(clicked ? `Clicando em ${clicked}.` : `Botão ${target} não encontrado nesta tela.`);
        return;
      }

      const semVerbo = norm
        .replace(/^(preencher|digitar|escrever|informar|colocar|campo)\s+/i, '')
        .trim();

      const parts = semVerbo.split(' ');
      if (parts.length >= 2) {
        const twoWords = parts.slice(0, 2).join(' ');
        const field = twoWords === 'e mail' ? 'e mail' : parts[0];
        const value = semVerbo.slice(field.length).trim();

        if (value) {
          const result = fillFieldByName(field, value);
          if (result.ok) {
            setUltimaFala('');
            falar(`${result.label} preenchido.`);
            return;
          }
        }
      }

      falar('Não entendi o comando. Você pode enviar a transcrição direto para o campo.');
    },
    [pathname, router, falar]
  );

  useEffect(() => {
    processRef.current = processarComando;
  }, [processarComando]);

  const enviarBuffer = useCallback(() => {
    const finalText = bufferRef.current.trim();
    bufferRef.current = '';
    setTranscricao('');
    encerrarEscuta();

    if (finalText) {
      processRef.current?.(finalText);
    }
  }, [encerrarEscuta]);

  const agendarEnvio = useCallback(() => {
    limparDebounce();
    debounceRef.current = window.setTimeout(() => {
      enviarBuffer();
    }, SILENCE_DEBOUNCE_MS);
  }, [limparDebounce, enviarBuffer]);

  useEffect(() => {
    return () => {
      limparDebounce();
      speechSeqRef.current += 1;
      gravandoRef.current = false;
      try {
        recRef.current?.stop();
      } catch {
        // Ignora no unmount
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [limparDebounce]);

  const alternarMicrofone = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setBloquearHover(false);
    setPainelAberto(true);

    if (gravandoRef.current) {
      enviarBuffer();
      return;
    }

    const SpeechAPI = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechAPI) {
      setFeedback('Use o Google Chrome ou Microsoft Edge para comandos de voz.');
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      speechSeqRef.current += 1;
      window.speechSynthesis.cancel();
    }

    bufferRef.current = '';
    setTranscricao('');
    setFeedback('');

    const rec = new SpeechAPI();
    rec.lang = 'pt-BR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      gravandoRef.current = true;
      setGravando(true);
    };

    rec.onresult = (event: SpeechRecognitionEvent) => {
      let finalChunk = '';
      let interimChunk = '';

      for (let i = 0; i < event.results.length; i++) {
        const transcript = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalChunk += `${transcript} `;
        } else {
          interimChunk += `${transcript} `;
        }
      }

      const combined = `${finalChunk}${interimChunk}`.replace(/\s+/g, ' ').trim();
      bufferRef.current = combined;
      setTranscricao(combined);

      if (combined) {
        agendarEnvio();
      }
    };

    rec.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === 'not-allowed') {
        encerrarEscuta();
        falar('Permita o acesso ao microfone no navegador.');
        return;
      }
      if (event.error === 'no-speech') {
        encerrarEscuta();
        return;
      }
      if (event.error !== 'aborted') {
        encerrarEscuta();
        setFeedback('Falha na captura de voz. Tente novamente.');
      }
    };

    rec.onend = () => {
      if (gravandoRef.current && bufferRef.current.trim()) {
        enviarBuffer();
        return;
      }
      encerrarEscuta();
    };

    recRef.current = rec;
    rec.start();
  };

  const sugestoes =
    pathname === '/contato'
      ? ['nome João Silva', 'e-mail...', 'mensagem Olá', 'enviar']
      : ['início', 'sobre', 'contato'];

  const textoDisponivel = (transcricao || ultimaFala).trim();

  return (
    <aside
      data-voice-widget="true"
      aria-label="Assistente de voz"
      onMouseEnter={() => {
        if (!bloquearHover) {
          setPainelAberto(true);
        }
      }}
      onMouseLeave={() => {
        setBloquearHover(false);
        if (!gravando && !feedback && !textoDisponivel) {
          setPainelAberto(false);
        }
      }}
      className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2 font-sans select-none"
    >
      {painelAberto && (feedback || textoDisponivel) && (
        <div
          role="status"
          aria-live="polite"
          className="w-72 rounded-xl border border-amber-500/30 bg-zinc-950/95 px-3.5 py-2.5 text-xs text-zinc-200 shadow-2xl backdrop-blur-xl"
        >
          {feedback && <p className="font-medium text-amber-300">{feedback}</p>}

          {textoDisponivel && (
            <div className={feedback ? 'mt-2 border-t border-zinc-800/80 pt-2' : ''}>
              <p className="text-[10px] font-medium text-zinc-400">Transcrição capturada:</p>
              <p className="mt-0.5 break-words text-xs font-semibold text-zinc-100">
                {textoDisponivel}
              </p>

              {hasEmailField && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => aplicarTranscricaoNoCampo('email')}
                  className="mt-2 w-full border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 hover:text-amber-200"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Jogar transcrição no E-mail
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {!painelAberto ? (
        <Button
          type="button"
          size="icon-lg"
          onClick={alternarMicrofone}
          aria-label="Abrir assistente de voz"
          className="h-11 w-11 rounded-xl bg-amber-400 text-zinc-950 shadow-xl hover:bg-amber-300"
        >
          <Mic className="h-5 w-5" />
        </Button>
      ) : (
        <div className="w-72 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-3 text-zinc-100 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-semibold tracking-wider text-amber-400 uppercase">
                {gravando ? 'Ouvindo' : 'Voz'}
              </p>
              <p className="truncate text-xs font-medium text-zinc-200">
                {transcricao || (gravando ? 'Fale naturalmente...' : 'Pronto')}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {gravando && transcricao && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="secondary"
                  onClick={enviarBuffer}
                  aria-label="Confirmar fala"
                  title="Confirmar fala"
                  className="bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                >
                  <Check className="h-4 w-4" />
                </Button>
              )}

              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => {
                  if (vozAtiva && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    speechSeqRef.current += 1;
                    window.speechSynthesis.cancel();
                  }
                  setVozAtiva((v: boolean) => !v);
                }}
                aria-label={vozAtiva ? 'Silenciar resposta por voz' : 'Ativar resposta por voz'}
                title={vozAtiva ? 'Voz ativa' : 'Voz silenciada'}
                className="text-zinc-300 hover:bg-zinc-800 hover:text-amber-400"
              >
                {vozAtiva ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4 text-zinc-500" />
                )}
              </Button>

              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={fecharPainel}
                aria-label="Fechar painel de voz"
                title="Fechar"
                className="text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </Button>

              <Button
                type="button"
                size="icon-sm"
                onClick={alternarMicrofone}
                aria-label={gravando ? 'Parar gravação' : 'Iniciar gravação'}
                className={
                  gravando
                    ? 'bg-red-500 text-white hover:bg-red-600'
                    : 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                }
              >
                {gravando ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <div className="mt-2.5 border-t border-zinc-800/80 pt-2">
            <div className="mb-1.5 text-[10px] font-medium text-zinc-400">
              Comandos sugeridos:
            </div>
            <div className="flex flex-wrap gap-1">
              {sugestoes.map((item: string) => (
                <span
                  key={item}
                  className="rounded-md border border-zinc-800 bg-zinc-900/90 px-2 py-0.5 text-[11px] text-zinc-300"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}