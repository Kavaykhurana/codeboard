import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client, { getApiError } from '../api/client';
import CodePanel from '../components/CodePanel/CodePanel';

const LANGUAGES = ['javascript', 'typescript', 'python', 'c++', 'java', 'go', 'rust', 'sql', 'html', 'css', 'other'];

const STARTER_CODE = `function summarizeReview(files) {
  return files.map((file) => ({
    path: file.path,
    changedLines: file.lines.length,
    risk: file.lines.length > 80 ? 'high' : 'normal'
  }));
}`;

export default function NewSnippet() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    language: 'javascript',
    description: '',
    code: STARTER_CODE
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function validate() {
    const nextErrors = {};
    if (form.title.trim().length < 3) nextErrors.title = 'Title must be at least 3 characters';
    if (!form.language) nextErrors.language = 'Choose a language';
    if (!form.code.trim()) nextErrors.code = 'Code is required';
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setError('');

    try {
      const res = await client.post('/snippets', form);
      navigate(`/snippets/${res.data.id}`);
    } catch (err) {
      setError(getApiError(err, 'Unable to create snippet'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="pageStack" onSubmit={handleSubmit}>
      <section className="pageHeader">
        <div>
          <h1>New snippet</h1>
          <p>Create a code review item, then submit it when reviewers are ready.</p>
        </div>
        <div className="headerActions">
          <button className="button buttonGhost" type="button" onClick={() => navigate('/dashboard')}>
            Cancel
          </button>
          <button className="button buttonPrimary" type="submit" disabled={loading}>
            {loading ? 'Creating...' : 'Create Snippet'}
          </button>
        </div>
      </section>

      {error && <div className="errorBox">{error}</div>}

      <section className="formPanel">
        <div className="formGrid">
          <label>
            Title
            <input
              value={form.title}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              placeholder="Refactor auth token refresh"
            />
            {fieldErrors.title && <span className="fieldError">{fieldErrors.title}</span>}
          </label>

          <label>
            Language
            <select
              value={form.language}
              onChange={(event) => setForm((prev) => ({ ...prev, language: event.target.value }))}
            >
              {LANGUAGES.map((language) => (
                <option key={language} value={language}>
                  {language}
                </option>
              ))}
            </select>
            {fieldErrors.language && <span className="fieldError">{fieldErrors.language}</span>}
          </label>
        </div>

        <label>
          Description
          <textarea
            value={form.description}
            onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
            placeholder="Explain the context and what reviewers should focus on."
          />
        </label>
      </section>

      <section className="formPanel">
        <div className="sectionTitle">
          <h2>Code</h2>
          <span>Monaco editor input</span>
        </div>
        <CodePanel
          editable
          code={form.code}
          language={form.language === 'c++' ? 'cpp' : form.language}
          comments={[]}
          selectedLine={null}
          onLineClick={() => {}}
          onChange={(value) => setForm((prev) => ({ ...prev, code: value || '' }))}
        />
        {fieldErrors.code && <span className="fieldError">{fieldErrors.code}</span>}
      </section>
    </form>
  );
}

