import { Check, Copy, Play } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import { useNavigate } from 'react-router-dom';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';

interface HastNode {
  type: string;
  value?: string;
  tagName?: string;
  properties?: { className?: unknown };
  children?: HastNode[];
}

function textOf(node: HastNode | undefined): string {
  if (!node) return '';
  if (node.type === 'text') return node.value ?? '';
  return (node.children ?? []).map(textOf).join('');
}

function CodeBlock({ node, children }: { node?: HastNode; children?: ReactNode }) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const codeNode = node?.children?.find((c) => c.tagName === 'code');
  const classes = codeNode?.properties?.className;
  const classList = Array.isArray(classes) ? classes.map(String) : [];
  const language = classList.find((c) => c.startsWith('language-'))?.replace('language-', '') ?? 'text';
  const code = textOf(codeNode).replace(/\n$/, '');
  const runnable = language === 'java' && /static\s+void\s+main/.test(code);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* portapapeles no disponible */
    }
  };

  return (
    <div className="code-block">
      <div className="code-block-header">
        <span className="code-lang">{language === 'text' ? 'salida' : language}</span>
        <div className="code-actions">
          {runnable && (
            <button className="code-action" onClick={() => navigate('/playground', { state: { code } })}>
              <Play size={13} /> Probar
            </button>
          )}
          <button className="code-action" onClick={copy} aria-label="Copiar código">
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>
      </div>
      {/* Enfocable para poder desplazar con el teclado los bloques de código anchos. */}
      <pre tabIndex={0}>{children}</pre>
    </div>
  );
}

const components: Components = {
  pre: ({ node, children }) => <CodeBlock node={node as HastNode}>{children}</CodeBlock>,
  table: ({ children }) => (
    <div className="table-wrap">
      <table>{children}</table>
    </div>
  ),
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
};

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={`prose ${className ?? ''}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[[rehypeHighlight, { detect: false }]]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
