import { useEffect, useMemo, useState } from 'react'
import { addBook, allBooks, removeBook, type Book } from '../lib/db'
import { useApp } from './app-context'

// First page of each lesson in files we know by name. Only page numbers live
// here; the pages themselves are always read from the learner's own file.
const MARKS: Record<string, Record<string, number>> = {
  'HSK-1-BH.pdf': { 3: 1, 4: 1, 5: 1, 6: 2, 7: 2, 8: 2, 9: 3, 10: 3, 11: 4, 12: 5, 13: 5, 14: 6, 15: 6 },
  'HSK-1-BT.pdf': { 1: 1, 2: 2, 3: 4, 4: 6, 5: 8, 6: 10, 7: 12, 8: 14, 9: 16, 10: 18, 11: 20, 12: 22, 13: 25, 14: 27, 15: 29, exam: 32 },
}

export function Books() {
  const { t } = useApp()
  const [books, setBooks] = useState<Book[] | null>(null)
  const [id, setId] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [failed, setFailed] = useState(false)
  useEffect(() => { void allBooks().then(setBooks) }, [])

  const book = books?.find((b) => b.id === id) ?? books?.[0]
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!book) return setUrl(null)
    const u = URL.createObjectURL(book.file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [book])
  const marks = useMemo(
    () => Object.entries(book?.marks ?? {}).sort((a, b) => a[1] - b[1] || Number(a[0]) - Number(b[0])),
    [book],
  )

  const add = async (files: File[]) => {
    setFailed(false)
    try {
      for (const f of files) {
        const file = new Blob([f], { type: 'application/pdf' })
        await addBook({ id: f.name, name: f.name.replace(/\.pdf$/i, ''), file, marks: MARKS[f.name] ?? {} })
        setId(f.name)
        setPage(1)
      }
    } catch {
      setFailed(true)
    }
    setBooks(await allBooks())
  }
  const remove = async () => {
    if (!book || !confirm(t('removeAsk', book.name))) return
    await removeBook(book.id)
    setId(null)
    setPage(1)
    setBooks(await allBooks())
  }
  if (!books) return <main />

  const picker = (
    <label className={books.length ? 'ghost' : 'main'}>
      {t('addPdf')}
      <input
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          void add(files)
        }}
      />
    </label>
  )
  if (!book) {
    return (
      <main className="empty">
        <h1>{t('bookEmpty')}</h1>
        {failed && <p className="alert" role="alert">{t('saveError')}</p>}
        {picker}
        <p className="note">{t('bookNote')}</p>
      </main>
    )
  }
  return (
    <main className="books">
      <div className="shelf">
        {books.map((b) => (
          <button type="button" key={b.id} className="tab" aria-pressed={b === book} onClick={() => { setId(b.id); setPage(1) }}>
            {b.name}
          </button>
        ))}
        {picker}
        {url && <a href={`${url}#page=${page}`} target="_blank" rel="noreferrer">{t('openAlone')}</a>}
        <button type="button" className="quiet" onClick={() => void remove()}>{t('remove')}</button>
      </div>
      {failed && <p className="alert" role="alert">{t('saveError')}</p>}
      {marks.length > 0 && (
        <nav className="lessons">
          {marks.map(([k, p]) => (
            <button type="button" key={k} className="quiet" onClick={() => setPage(p)}>
              {k === 'exam' ? t('exam') : t('lesson', k)}
            </button>
          ))}
        </nav>
      )}
      {url && <iframe key={`${url}-${page}`} title={book.name} src={`${url}#page=${page}&navpanes=0&view=FitH`} />}
    </main>
  )
}
