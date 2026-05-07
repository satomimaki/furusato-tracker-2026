import { useState, useEffect, useCallback } from 'react'
import { Plus, Trash2, Edit3, Check, X } from 'lucide-react'
import { supabase } from './supabaseClient'

// ふるさと納税トラッカー (Supabase版)
//
// 単位の規則:
//   入力: 万円（小数1桁、例 5.8）
//   内部・DB: 円（整数、例 58000）
//   表示: 万円（小数1桁）と 円（カンマ区切り）の両方

const PEOPLE = [
  { key: 'S', label: 'S' },
  { key: 'Y', label: 'Y' },
]

const DEFAULT_MAX = 170000

const manToYen = (man) => Math.round(parseFloat(man) * 10000)
const yenToMan = (yen) => (yen / 10000).toFixed(1)
const yenFmt = (yen) => yen.toLocaleString('ja-JP')

export default function App() {
  const thisYear = new Date().getFullYear()

  const [years, setYears] = useState([])
  const [currentYear, setCurrentYear] = useState(thisYear)
  const [currentPerson, setCurrentPerson] = useState('S')
  const [settings, setSettings] = useState({ S: { max: DEFAULT_MAX }, Y: { max: DEFAULT_MAX } })
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // フォーム/編集状態
  const [editingMax, setEditingMax] = useState(false)
  const [maxInput, setMaxInput] = useState('')
  const today = new Date().toISOString().split('T')[0]
  const [newDate, setNewDate] = useState(today)
  const [newName, setNewName] = useState('')
  const [newAmount, setNewAmount] = useState('')
  const [showAddYear, setShowAddYear] = useState(false)
  const [newYearInput, setNewYearInput] = useState(String(thisYear + 1))

  // 年リストとS/Y設定の確保
  const ensureYearSettings = useCallback(async (year) => {
    const { data: existing, error: e1 } = await supabase
      .from('furusato_settings')
      .select('person_key')
      .eq('year', year)
    if (e1) throw e1
    const existingKeys = new Set((existing || []).map((r) => r.person_key))
    const toInsert = PEOPLE.filter((p) => !existingKeys.has(p.key)).map((p) => ({
      year,
      person_key: p.key,
      max_amount: DEFAULT_MAX,
    }))
    if (toInsert.length > 0) {
      const { error: e2 } = await supabase.from('furusato_settings').insert(toInsert)
      if (e2) throw e2
    }
  }, [])

  // 初期ロード
  useEffect(() => {
    (async () => {
      try {
        const { data, error: e } = await supabase.from('furusato_settings').select('year')
        if (e) throw e
        let yearList = Array.from(new Set((data || []).map((r) => r.year))).sort((a, b) => a - b)
        if (!yearList.includes(thisYear)) {
          await ensureYearSettings(thisYear)
          yearList = [...yearList, thisYear].sort((a, b) => a - b)
        }
        setYears(yearList)
        setCurrentYear(thisYear)
      } catch (err) {
        setError('初期データ読み込みエラー: ' + err.message)
      } finally {
        setLoading(false)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 年変更時のデータ取得
  const loadYear = useCallback(async (year) => {
    try {
      const { data: settingsRows, error: e1 } = await supabase
        .from('furusato_settings')
        .select('*')
        .eq('year', year)
      if (e1) throw e1
      const newSettings = { S: { max: DEFAULT_MAX }, Y: { max: DEFAULT_MAX } }
      for (const r of settingsRows || []) {
        if (newSettings[r.person_key]) newSettings[r.person_key].max = r.max_amount
      }
      setSettings(newSettings)

      const { data: itemRows, error: e2 } = await supabase
        .from('furusato_items')
        .select('*')
        .eq('year', year)
        .order('purchase_date', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })
      if (e2) throw e2
      setItems(itemRows || [])
    } catch (err) {
      setError('年データ読み込みエラー: ' + err.message)
    }
  }, [])

  useEffect(() => {
    if (!loading) loadYear(currentYear)
  }, [currentYear, loading, loadYear])

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="text-stone-500 text-sm tracking-widest">読み込み中…</div>
      </div>
    )
  }

  const personSettings = settings[currentPerson]
  const personItems = items.filter((it) => it.person_key === currentPerson)
  const total = personItems.reduce((s, it) => s + it.amount, 0)
  const remaining = personSettings.max - total
  const pct = personSettings.max > 0 ? Math.min(100, (total / personSettings.max) * 100) : 0
  const isOver = remaining < 0

  function startEditMax() {
    setMaxInput(yenToMan(personSettings.max))
    setEditingMax(true)
  }

  async function saveMax() {
    const yen = manToYen(maxInput)
    if (isNaN(yen) || yen < 0) {
      setError('上限額が不正です')
      return
    }
    try {
      const { error: e } = await supabase
        .from('furusato_settings')
        .update({ max_amount: yen })
        .eq('year', currentYear)
        .eq('person_key', currentPerson)
      if (e) throw e
      setSettings((prev) => ({ ...prev, [currentPerson]: { max: yen } }))
      setEditingMax(false)
      setError(null)
    } catch (err) {
      setError('上限額保存エラー: ' + err.message)
    }
  }

  async function addItem() {
    const yen = manToYen(newAmount)
    if (!newName.trim()) {
      setError('品目を入力してください')
      return
    }
    if (isNaN(yen) || yen <= 0) {
      setError('金額（万円）を入力してください（例: 5.8）')
      return
    }
    try {
      const { data: inserted, error: e } = await supabase
        .from('furusato_items')
        .insert({
          year: currentYear,
          person_key: currentPerson,
          purchase_date: newDate || null,
          item_name: newName.trim(),
          amount: yen,
        })
        .select()
        .single()
      if (e) throw e
      setItems((prev) => [inserted, ...prev])
      setNewName('')
      setNewAmount('')
      setNewDate(today)
      setError(null)
    } catch (err) {
      setError('追加エラー: ' + err.message)
    }
  }

  async function deleteItem(id) {
    try {
      const { error: e } = await supabase.from('furusato_items').delete().eq('id', id)
      if (e) throw e
      setItems((prev) => prev.filter((it) => it.id !== id))
    } catch (err) {
      setError('削除エラー: ' + err.message)
    }
  }

  async function addYear() {
    const y = parseInt(newYearInput, 10)
    if (isNaN(y) || y < 2000 || y > 2100) {
      setError('年が不正です')
      return
    }
    if (years.includes(y)) {
      setError('既に存在する年です')
      return
    }
    try {
      await ensureYearSettings(y)
      const newYears = [...years, y].sort((a, b) => a - b)
      setYears(newYears)
      setCurrentYear(y)
      setShowAddYear(false)
      setError(null)
    } catch (err) {
      setError('年追加エラー: ' + err.message)
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <div className="max-w-3xl mx-auto px-5 py-8">
        {/* ヘッダー */}
        <header className="mb-8 border-b border-stone-300 pb-6">
          <div className="text-xs tracking-[0.3em] text-stone-500 mb-2">FURUSATO NOZEI</div>
          <h1 className="text-3xl font-normal tracking-wider">ふるさと納税 管理</h1>
        </header>

        {error && (
          <div className="mb-4 px-4 py-3 bg-red-50 border-l-2 border-red-400 text-sm text-red-800 flex items-start justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-2 text-red-600">
              <X size={16} />
            </button>
          </div>
        )}

        {/* 年セレクタ */}
        <div className="mb-6 flex items-center gap-3 flex-wrap">
          <div className="text-xs tracking-widest text-stone-500">年度</div>
          <div className="flex gap-1 flex-wrap">
            {years.map((y) => (
              <button
                key={y}
                onClick={() => setCurrentYear(y)}
                className={`px-3 py-1.5 text-sm border transition ${
                  currentYear === y
                    ? 'bg-stone-900 text-stone-50 border-stone-900'
                    : 'bg-stone-50 text-stone-700 border-stone-300 hover:border-stone-500'
                }`}
                style={{ fontFamily: 'system-ui, sans-serif' }}
              >
                {y}
              </button>
            ))}
            {!showAddYear ? (
              <button
                onClick={() => setShowAddYear(true)}
                className="px-3 py-1.5 text-sm border border-dashed border-stone-400 text-stone-500 hover:border-stone-700 hover:text-stone-800"
                style={{ fontFamily: 'system-ui, sans-serif' }}
              >
                <Plus size={14} className="inline" /> 年を追加
              </button>
            ) : (
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  value={newYearInput}
                  onChange={(e) => setNewYearInput(e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-stone-300 bg-white"
                  style={{ fontFamily: 'system-ui, sans-serif' }}
                />
                <button onClick={addYear} className="p-1 text-green-700 hover:bg-green-50">
                  <Check size={16} />
                </button>
                <button onClick={() => setShowAddYear(false)} className="p-1 text-stone-500 hover:bg-stone-100">
                  <X size={16} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 人物タブ */}
        <div className="flex border-b border-stone-300 mb-6">
          {PEOPLE.map((p) => (
            <button
              key={p.key}
              onClick={() => {
                setCurrentPerson(p.key)
                setEditingMax(false)
              }}
              className={`px-6 py-3 text-sm tracking-wider border-b-2 transition -mb-px ${
                currentPerson === p.key
                  ? 'border-stone-900 text-stone-900'
                  : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* サマリーカード */}
        <div className="bg-white border border-stone-200 p-6 mb-6">
          <div className="grid grid-cols-3 gap-4 mb-5">
            <div>
              <div className="text-xs tracking-widest text-stone-500 mb-1">上限額</div>
              {editingMax ? (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step="0.1"
                    value={maxInput}
                    onChange={(e) => setMaxInput(e.target.value)}
                    className="w-20 px-2 py-1 text-base border border-stone-400 bg-white"
                    style={{ fontFamily: 'system-ui, sans-serif' }}
                  />
                  <span className="text-sm text-stone-600">万円</span>
                  <button onClick={saveMax} className="p-1 text-green-700">
                    <Check size={16} />
                  </button>
                  <button onClick={() => setEditingMax(false)} className="p-1 text-stone-500">
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={startEditMax}
                  className="text-xl font-normal hover:bg-stone-50 px-1 py-0.5 -mx-1 -my-0.5 group flex items-baseline gap-2"
                  style={{ fontFamily: 'system-ui, sans-serif' }}
                >
                  {yenToMan(personSettings.max)}
                  <span className="text-xs text-stone-500">万円</span>
                  <Edit3 size={12} className="text-stone-400 opacity-0 group-hover:opacity-100" />
                </button>
              )}
            </div>
            <div>
              <div className="text-xs tracking-widest text-stone-500 mb-1">使用済み</div>
              <div className="text-xl" style={{ fontFamily: 'system-ui, sans-serif' }}>
                {yenToMan(total)}
                <span className="text-xs text-stone-500 ml-1">万円</span>
              </div>
              <div className="text-xs text-stone-400" style={{ fontFamily: 'system-ui, sans-serif' }}>
                {yenFmt(total)}円
              </div>
            </div>
            <div>
              <div className="text-xs tracking-widest text-stone-500 mb-1">残り</div>
              <div
                className={`text-xl ${isOver ? 'text-red-700' : 'text-stone-900'}`}
                style={{ fontFamily: 'system-ui, sans-serif' }}
              >
                {yenToMan(remaining)}
                <span className="text-xs ml-1">万円</span>
              </div>
              <div
                className={`text-xs ${isOver ? 'text-red-600' : 'text-stone-400'}`}
                style={{ fontFamily: 'system-ui, sans-serif' }}
              >
                {yenFmt(remaining)}円
                {isOver && ' (超過)'}
              </div>
            </div>
          </div>

          <div className="h-1.5 bg-stone-100 overflow-hidden">
            <div
              className={`h-full transition-all ${isOver ? 'bg-red-500' : pct > 90 ? 'bg-amber-500' : 'bg-stone-700'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="text-xs text-stone-500 mt-1.5 text-right" style={{ fontFamily: 'system-ui, sans-serif' }}>
            {pct.toFixed(1)}%
          </div>
        </div>

        {/* 追加フォーム */}
        <div className="bg-white border border-stone-200 p-5 mb-6">
          <div className="text-xs tracking-widest text-stone-500 mb-3">購入記録を追加</div>
          <div className="grid grid-cols-12 gap-2" style={{ fontFamily: 'system-ui, sans-serif' }}>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="col-span-4 px-3 py-2 text-sm border border-stone-300 bg-white"
            />
            <input
              type="text"
              placeholder="品目（例: オムツ）"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="col-span-5 px-3 py-2 text-sm border border-stone-300 bg-white"
            />
            <div className="col-span-3 flex items-center border border-stone-300 bg-white">
              <input
                type="number"
                step="0.1"
                placeholder="5.8"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 text-sm bg-transparent outline-none"
              />
              <span className="text-xs text-stone-500 pr-2">万円</span>
            </div>
          </div>
          <button
            onClick={addItem}
            className="mt-3 px-4 py-2 bg-stone-900 text-stone-50 text-sm tracking-wider hover:bg-stone-700 flex items-center gap-1.5"
            style={{ fontFamily: 'system-ui, sans-serif' }}
          >
            <Plus size={14} />
            追加
          </button>
        </div>

        {/* 一覧 */}
        <div className="bg-white border border-stone-200">
          <div className="px-5 py-3 border-b border-stone-200 flex items-center justify-between">
            <div className="text-xs tracking-widest text-stone-500">記録 ({personItems.length}件)</div>
          </div>
          {personItems.length === 0 ? (
            <div className="px-5 py-12 text-center text-stone-400 text-sm">記録がありません</div>
          ) : (
            <div>
              {personItems.map((it) => (
                <div
                  key={it.id}
                  className="px-5 py-3 border-b border-stone-100 last:border-b-0 grid grid-cols-12 gap-2 items-center hover:bg-stone-50"
                >
                  <div className="col-span-3 text-xs text-stone-500" style={{ fontFamily: 'system-ui, sans-serif' }}>
                    {it.purchase_date || <span className="text-stone-300">—</span>}
                  </div>
                  <div className="col-span-5 text-sm">{it.item_name}</div>
                  <div className="col-span-3 text-sm text-right" style={{ fontFamily: 'system-ui, sans-serif' }}>
                    {yenToMan(it.amount)}
                    <span className="text-xs text-stone-500 ml-1">万円</span>
                  </div>
                  <div className="col-span-1 text-right">
                    <button
                      onClick={() => deleteItem(it.id)}
                      className="text-stone-400 hover:text-red-600 p-1"
                      aria-label="削除"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-8 text-xs text-stone-400 text-center">Supabase永続化版</div>
      </div>
    </div>
  )
}
