import { useEffect, useMemo, useRef } from 'react';
import Editor from '@monaco-editor/react';
import styles from './CodePanel.module.css';

export default function CodePanel({ code, language, comments, onLineClick, selectedLine, editable = false, onChange }) {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef([]);

  const commentsByLine = useMemo(() => {
    return comments.reduce((acc, comment) => {
      if (!comment.parent_id) {
        acc[comment.line_number] = (acc[comment.line_number] || 0) + 1;
      }
      return acc;
    }, {});
  }, [comments]);

  useEffect(() => {
    if (!editorRef.current || !monacoRef.current || editable) return;

    const monaco = monacoRef.current;
    const commentDecorations = Object.entries(commentsByLine).map(([line, count]) => ({
      range: new monaco.Range(Number(line), 1, Number(line), 1),
      options: {
        isWholeLine: true,
        glyphMarginClassName: 'commented-line-glyph',
        className: 'commented-line-highlight',
        glyphMarginHoverMessage: { value: `${count} thread${count === 1 ? '' : 's'} on this line` }
      }
    }));

    const selectedDecoration = selectedLine
      ? [
          {
            range: new monaco.Range(selectedLine, 1, selectedLine, 1),
            options: {
              isWholeLine: true,
              className: 'selected-line-highlight'
            }
          }
        ]
      : [];

    decorationsRef.current = editorRef.current.deltaDecorations(
      decorationsRef.current,
      [...commentDecorations, ...selectedDecoration]
    );
  }, [commentsByLine, selectedLine, editable]);

  function handleMount(editor, monaco) {
    editorRef.current = editor;
    monacoRef.current = monaco;

    if (!editable) {
      editor.onMouseDown((event) => {
        const lineNumber = event.target.position?.lineNumber;
        if (lineNumber) {
          onLineClick(lineNumber);
        }
      });
    }
  }

  return (
    <div className={styles.panel}>
      <Editor
        height={editable ? '420px' : '70vh'}
        language={language}
        value={code}
        theme="vs-dark"
        onChange={onChange}
        onMount={handleMount}
        options={{
          readOnly: !editable,
          minimap: { enabled: false },
          glyphMargin: !editable,
          lineNumbers: 'on',
          fontFamily: 'JetBrains Mono, SFMono-Regular, Consolas, monospace',
          fontSize: 13.5,
          lineHeight: 22,
          scrollBeyondLastLine: false,
          wordWrap: 'on',
          padding: { top: 14, bottom: 14 },
          renderLineHighlight: 'all',
          automaticLayout: true
        }}
      />
    </div>
  );
}

