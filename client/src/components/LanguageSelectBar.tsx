import {
  LANGUAGE_CODES,
  LanguageCode,
} from 'src/models/language'
import LanguageSelect from './LanguageSelect'
import { useCallback, useMemo } from 'react'

const LanguageSelectBar: React.FC<{
  fromLang: LanguageCode
  toLang: LanguageCode
  setFromLang: (l: LanguageCode) => void
  setToLang: (l: LanguageCode) => void
}> = ({ fromLang, toLang, setFromLang, setToLang }) => {
  const toggle = useCallback(() => {
    setFromLang(toLang)
    setToLang(fromLang)
  }, [setFromLang, toLang, setToLang, fromLang])

  const fromOptions = useMemo(
    () => LANGUAGE_CODES.filter((c) => c !== toLang),
    [toLang],
  )
  const toOptions = useMemo(
    () => LANGUAGE_CODES.filter((c) => c !== fromLang),
    [fromLang],
  )

  return (
    <>
      <LanguageSelect
        lang={fromLang}
        backgroundColor="#bd99fe"
        color="white"
        options={fromOptions}
        onValueChange={(l: LanguageCode) => setFromLang(l)}
      />
      <div
        className="cursor-pointer select-none rounded-lg py-2 px-4 transition-all ease-in-out hover:bg-slate-300 hover:text-slate-700"
        onClick={toggle}
      >
        ↔
      </div>
      <LanguageSelect
        lang={toLang}
        backgroundColor="#8fe78a"
        color="black"
        options={toOptions}
        onValueChange={(l: LanguageCode) => setToLang(l)}
      />
    </>
  )
}

export default LanguageSelectBar
