import { Vocab } from '../hooks/useVocab'
import CloseButton from 'src/components/CloseButton'
import DefinitionText from './DefinitionText'

type VocabSheetProps = {
  visible: boolean
  vocabList: Vocab[]
  onClose: () => void
  onRemove: (v: Vocab) => void
}

const VocabSheet = ({
  visible,
  vocabList,
  onClose,
  onRemove,
}: VocabSheetProps) => (
  <div
    className={`fixed left-1/2 top-1/2 flex h-[calc(100vh-2rem)] max-h-full w-[calc(100vw-2rem)] max-w-full flex-grow -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-lg bg-white py-12 px-4 shadow-md ring-2 ring-slate-900/5 md:top-[calc(50%+2rem)]  md:max-h-[45rem] md:max-w-sm ${
      !visible ? '-z-50 opacity-0' : 'z-50'
    }`}
  >
    {(!vocabList || vocabList.length === 0) && (
      <span className="text-center italic">
        No vocab words added
      </span>
    )}
    {vocabList.map((vocab) => (
      <div
        className="relative max-h-64 overflow-y-auto rounded-lg p-4 shadow-inner ring-2 ring-slate-900/5"
        key={vocab.word.clean}
      >
        <CloseButton
          onClick={() => onRemove(vocab)}
          className="absolute top-2 right-2 bg-red-400 text-white"
        />
        <DefinitionText vocab={vocab} />
      </div>
    ))}
    <CloseButton
      onClick={onClose}
      className="bg-red absolute right-2 top-2"
    />
  </div>
)

export default VocabSheet
