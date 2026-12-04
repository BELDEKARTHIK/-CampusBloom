import { useCallback, useEffect, useRef, useState } from 'react';

// Thin wrapper around the browser's native SpeechRecognition API so students
// can explain a topic out loud instead of typing. Only the resulting text is
// sent to the server — CampusBloom never uploads raw audio.
//
// Notes on reliability:
//  - Mic permission is requested explicitly first so a blocked mic gives a clear message.
//  - A fresh recognition object is created on every start (reusing one fails in some browsers).
//  - Chrome/Edge stop on their own after a pause; we auto-restart while the user is still recording.
//  - Errors are translated into plain-language messages instead of being swallowed.

const ERROR_MESSAGES = {
  'not-allowed':
    'Microphone access is blocked. Click the lock icon next to the address bar, allow the microphone for this site, then press Start again.',
  'service-not-allowed':
    'The browser blocked speech recognition. On Windows, open Settings → Privacy & security → Speech and turn on "Online speech recognition", then try again.',
  'audio-capture': 'No microphone was found. Plug one in (or pick it in your system sound settings) and try again.',
  network:
    'Could not reach the speech service. Voice typing needs an internet connection — on Windows/Edge also make sure "Online speech recognition" is on. You can still type your explanation instead.',
  'language-not-supported': 'This browser does not support English (US) voice recognition.',
};

const getImpl = () =>
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export default function useSpeechRecognition() {
  const [isSupported] = useState(() => !!getImpl());
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);

  const recognitionRef = useRef(null);
  const wantListeningRef = useRef(false);
  const fatalErrorRef = useRef(false);

  const teardown = useCallback(() => {
    const r = recognitionRef.current;
    recognitionRef.current = null;
    if (!r) return;
    r.onresult = null;
    r.onerror = null;
    r.onend = null;
    try {
      r.abort();
    } catch {
      // already stopped
    }
  }, []);

  const createAndStart = useCallback(() => {
    const Impl = getImpl();
    if (!Impl) return;
    const recognition = new Impl();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalChunk += text;
        else interimChunk += text;
      }
      if (finalChunk) {
        setTranscript((prev) => (prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()));
      }
      setInterim(interimChunk);
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') return;
      if (event.error === 'no-speech') {
        setError("Didn't catch anything yet — speak closer to the mic.");
        return; // not fatal; onend will restart
      }
      fatalErrorRef.current = true;
      wantListeningRef.current = false;
      setError(ERROR_MESSAGES[event.error] || `Voice input stopped (${event.error}). You can type instead.`);
    };

    recognition.onend = () => {
      setInterim('');
      // Browsers end the session after silence; keep going if the user hasn't pressed Stop.
      if (wantListeningRef.current && !fatalErrorRef.current) {
        try {
          createAndStart();
          return;
        } catch {
          // fall through to stopped state
        }
      }
      wantListeningRef.current = false;
      setListening(false);
    };

    teardown();
    recognitionRef.current = recognition;
    recognition.start();
  }, [teardown]);

  const start = useCallback(async () => {
    if (!getImpl()) return;
    setError(null);
    fatalErrorRef.current = false;

    // Ask for the mic explicitly so permission problems produce a clear message.
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch (err) {
        setError(
          err?.name === 'NotFoundError'
            ? ERROR_MESSAGES['audio-capture']
            : ERROR_MESSAGES['not-allowed']
        );
        return;
      }
    }

    try {
      wantListeningRef.current = true;
      createAndStart();
      setListening(true);
    } catch {
      wantListeningRef.current = false;
      setListening(false);
      setError('Could not start voice input. Reload the page and try again, or type your explanation.');
    }
  }, [createAndStart]);

  const stop = useCallback(() => {
    wantListeningRef.current = false;
    setListening(false);
    setInterim('');
    const r = recognitionRef.current;
    if (r) {
      try {
        r.stop();
      } catch {
        // already stopped
      }
    }
  }, []);

  const reset = useCallback(() => {
    setTranscript('');
    setInterim('');
    setError(null);
  }, []);

  useEffect(
    () => () => {
      wantListeningRef.current = false;
      teardown();
    },
    [teardown]
  );

  return { isSupported, listening, transcript, interim, setTranscript, error, start, stop, reset };
}
