import Tutorial from 'src/components/Tutorial'
import SimpleLayout from 'src/layouts/SimpleLayout'

const DESCRIPTIONS = [
  'The reading view shows the current page of the book in the target language. Swipe left or right to change the page. Tap the page number to jump to a specific page.',
  'The bottom right button switches between translations',
  'The original langauge view is a scrollable section that shows the current chanpter in your native language',
  'Tap on a word in the target language view to see its definition',
  "If the word's definition is found, you can add it to your vocab bank by clicking the +",
  'Words in your vocab bank are highlighted.\nTry to remember the definition when you next see the word in text! Use context clues or your native language view to help',
  'At any time, click the vocab button in the bottom left to see all the words you have added',
  'You can clear out any words you have added by clicking the x',
]

const ReaderTutorial = () => (
  <SimpleLayout simple>
    <Tutorial
      numPages={DESCRIPTIONS.length}
      tutorialId="reader"
      descriptions={DESCRIPTIONS}
    />
  </SimpleLayout>
)

export default ReaderTutorial
