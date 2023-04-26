import { Link } from 'react-router-dom'
import useDocs from '../../hooks/useDocs'
import SimpleLayout from '../../layouts/SimpleLayout'
import Tag from '../../components/Tag'

const Docs: React.FC = ({ ...props }) => {
  const { docs, isLoading } = useDocs()

  if (isLoading) return <></>

  return (
    <section {...props}>
      {docs?.map(({ id, title, author, lang }) => {
        const [languageBase, country] = lang.split('-')
        return (
          <Link key={id} to={`/documents/${id}`}>
            <div className="relative mb-4 block rounded border-b-2 bg-slate-50 px-4 pb-4 pt-4 transition-all ease-in-out hover:bg-slate-200">
              <h3>{title}</h3>
              <p className="text-slate-500">{author}</p>
              <Tag
                className="absolute right-2"
                style={{
                  backgroundColor: '#8fe78a',
                  color: 'black',
                }}
              >
                {languageBase} {country.toLocaleUpperCase()}
              </Tag>
            </div>
          </Link>
        )
      })}
    </section>
  )
}

const ExplorePage = () => (
  <SimpleLayout>
    <Docs />
  </SimpleLayout>
)

export default ExplorePage
