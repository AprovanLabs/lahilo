import { query } from '../utils/http'
import useCursorQuery from './useCursorQuery'

export type DocumentMetadata = {
  id: string
  title: string
  author: string
  lang: string
  group: 'users' | 'orgs' | 'public'
  groupId: string
  toLangs?: string[]
}

const useDocs = ({
  fromLang,
  toLang,
  group,
  groupId,
}: {
  fromLang?: string
  toLang?: string
  group?: 'public' | 'users' | 'orgs'
  groupId?: string
} = {}) => {
  const {
    data: docs,
    isRefetching: isDocsLoading,
    isLoading: isNextDocsLoading,
    isNext,
    isPrev,
    next,
    prev,
  } = useCursorQuery<DocumentMetadata[]>(
    ['docs', fromLang, toLang, group, groupId],
    (cursor?: string) =>
      query(`docs`, {
        params: {
          fromLang,
          toLang,
          limit: 10,
          ...(group && { group }),
          ...(groupId && { groupId }),
          ...(cursor && { cursor }),
        },
        headers: cursor && { 'X-Cursor': cursor },
      }).then((response) =>
        Promise.all([
          response.json() as Promise<DocumentMetadata[]>,
          Promise.resolve(
            (response.headers as Headers)?.get(
              'X-Cursor',
            ) ?? undefined,
          ),
        ]),
      ),
  )

  return {
    docs,
    isLoading: isDocsLoading,
    isNextLoading: isNextDocsLoading,
    isNext,
    isPrev,
    next,
    prev,
  }
}

export default useDocs
