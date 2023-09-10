import { Vocab } from '../hooks/useVocab'
import CloseButton from 'src/components/CloseButton'
import DefinitionText from './DefinitionText'
import Modal, { ModalProps } from './Modal'

type VocabSheetProps = {
  vocab: Vocab[]
  onRemove: (v: Vocab) => void
} & ModalProps

const VocabSheet = ({
  vocab,
  onRemove,
  ...props
}: VocabSheetProps) => (
  <Modal {...props}>
    {(!vocab || vocab.length === 0) && (
      <span className="text-center italic">
        No vocab words added
      </span>
    )}
    {vocab.map((vocab) => (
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
  </Modal>
)

export default VocabSheet
