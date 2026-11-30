import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { advisorService, aiService } from '../api/aiService';
import AgentChat from '../components/advisor/AgentChat';
import { Button, Panel } from '../components/ui';
import { cn } from '../lib/cn';

const KolamScene = lazy(() => import('../three/KolamScene'));

const LANGS = [
  { id: 'auto', label: 'Auto' },
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'hinglish', label: 'Hinglish' },
];

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function ConversationItem({ convo, active, onSelect, onDelete, onRename }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(convo.title);
  return (
    <li className={cn('group rounded-ctl', active ? 'bg-sunk-2' : 'hover:bg-sunk')}>
      {editing ? (
        <form className="flex items-center gap-1 p-1.5" onSubmit={(e) => { e.preventDefault(); onRename(title); setEditing(false); }}>
          <input autoFocus value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className="field h-10 min-w-0 flex-1 px-2.5" aria-label="Conversation title" />
          <button type="submit" className="press grid h-10 w-9 place-items-center rounded-ctl text-pos hover:bg-surface" aria-label="Save title"><Check className="h-4 w-4" /></button>
          <button type="button" onClick={() => setEditing(false)} className="press grid h-10 w-9 place-items-center rounded-ctl text-fg-faint hover:bg-surface" aria-label="Cancel"><X className="h-4 w-4" /></button>
        </form>
      ) : (
        <div className="flex items-center pr-1">
          <button onClick={onSelect} aria-current={active || undefined} className="min-w-0 flex-1 rounded-ctl px-3 py-2.5 text-left">
            <span className="block truncate text-[15px] font-medium text-fg">{convo.title}</span>
            <span className="block truncate text-[13px] text-fg-faint">{timeAgo(convo.updated_at)}, {convo.preview || `${convo.messages} messages`}</span>
          </button>
          <span className="flex opacity-100 transition-opacity lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
            <button onClick={() => setEditing(true)} aria-label={`Rename ${convo.title}`} className="press grid h-10 w-9 place-items-center rounded-ctl text-fg-faint hover:text-fg"><Pencil className="h-4 w-4" /></button>
            <button onClick={onDelete} aria-label={`Delete ${convo.title}`} className="press grid h-10 w-9 place-items-center rounded-ctl text-fg-faint hover:text-neg"><Trash2 className="h-4 w-4" /></button>
          </span>
        </div>
      )}
    </li>
  );
}

export default function Advisor() {
  const [thinking, setThinking] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [chatKey, setChatKey] = useState(0);
  const [language, setLanguage] = useState('auto');

  const loadConversations = useCallback(() => advisorService.listConversations().then(setConversations).catch(() => {}), []);

  useEffect(() => {
    loadConversations();
    aiService.getPreferences().then((p) => setLanguage(p.language)).catch(() => {});
  }, [loadConversations]);

  const newChat = () => { setActiveId(null); setChatKey((k) => k + 1); };

  const changeLanguage = async (lang) => {
    setLanguage(lang);
    try {
      await aiService.setLanguage(lang);
      toast.success(`Advisor language: ${LANGS.find((l) => l.id === lang).label}`);
    } catch {
      toast.error('Could not save language');
    }
  };

  const remove = async (id) => {
    try {
      await advisorService.deleteConversation(id);
      if (id === activeId) newChat();
      loadConversations();
    } catch {
      toast.error('Could not delete the conversation');
    }
  };

  const rename = async (id, title) => {
    try {
      await advisorService.renameConversation(id, title);
      loadConversations();
    } catch {
      toast.error('Could not rename');
    }
  };

  return (
    <div className="grid gap-6 lg:h-[calc(100dvh-12.5rem)] lg:min-h-[560px] lg:grid-cols-[300px_1fr]">
      <Panel className="order-2 flex min-h-0 flex-col overflow-hidden lg:order-1">
        <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
          <h2 className="title text-xl">Conversations</h2>
          <Button size="sm" variant="secondary" onClick={newChat}><Plus className="h-4 w-4" aria-hidden="true" /> New chat</Button>
        </div>
        <ul className="max-h-72 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2 lg:max-h-none">
          {conversations.length === 0 && <li className="px-3 py-4 text-[15px] text-fg-muted">Your chats are saved here, so you can pick one up later.</li>}
          {conversations.map((c) => (
            <ConversationItem key={c.id} convo={c} active={c.id === activeId}
              onSelect={() => setActiveId(c.id)} onDelete={() => remove(c.id)} onRename={(t) => rename(c.id, t)} />
          ))}
        </ul>
        <div className="border-t border-line p-4">
          <p className="mb-2 text-sm font-medium text-fg" id="reply-language">Reply language</p>
          <div role="radiogroup" aria-labelledby="reply-language" className="grid grid-cols-4 gap-1 rounded-ctl bg-sunk-2 p-1">
            {LANGS.map((l) => (
              <button key={l.id} role="radio" aria-checked={language === l.id} onClick={() => changeLanguage(l.id)}
                className={cn('press h-9 rounded-[0.55rem] text-[13px] font-medium', language === l.id ? 'bg-surface text-fg shadow-[0_1px_0_rgb(255_255_255/0.06)_inset,0_2px_8px_rgb(0_0_0/0.45)]' : 'text-fg-muted hover:text-fg')}>
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      <Panel className="order-1 flex h-[calc(100dvh-11.5rem)] min-h-[460px] flex-col overflow-hidden lg:order-2 lg:h-auto lg:min-h-0">
        <div className="on-deep flex items-center gap-4 bg-ground px-4 py-3 sm:px-6" style={{ backgroundImage: 'radial-gradient(40% 160% at 12% 50%, var(--glow-rani), transparent 75%)' }}>
          <div className="h-16 w-20 shrink-0"><Suspense fallback={null}><KolamScene cols={4} rows={3} energy={thinking ? 1.6 : 0.3} spin={thinking ? 0.7 : 0.25} className="h-full w-full" /></Suspense></div>
          <div className="min-w-0 flex-1">
            <h1 className="title truncate text-xl">{conversations.find((c) => c.id === activeId)?.title || 'Ask about your money'}</h1>
            <p className="truncate text-sm text-fg-muted" role="status">{thinking ? 'Working on it' : 'Cites its sources and saves nothing without your yes'}</p>
          </div>
          <p className="hidden text-[13px] text-fg-faint xl:block">Enter to send, Shift+Enter for a new line</p>
        </div>
        <AgentChat
          key={chatKey}
          conversationId={activeId}
          language={language}
          onThinking={setThinking}
          onConversation={(id) => { setActiveId(id); loadConversations(); }}
          className="min-h-0 flex-1"
        />
      </Panel>
    </div>
  );
}
