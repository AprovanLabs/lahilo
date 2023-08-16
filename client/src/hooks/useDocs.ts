import { API_URL } from '../constants'
import { get } from '../utils/http'
import { useQuery } from '@tanstack/react-query'

type DocumentMetadata = {
    id: string
    title: string
    author: string
    lang: string
    group: string
    groupId: string
}

const useDocs = ({
    fromLang,
    toLang,
}: {
    fromLang?: string
    toLang?: string
} = {}) => {
    const { data: docs, isLoading: isDocsLoading } = useQuery<
        DocumentMetadata[]
    >(['docs', fromLang, toLang], () =>
        get(`${API_URL}/docs`, {
            params: { fromLang, toLang },
        }).then((res) =>
            res
                ? res.map((dm: any) => ({
                    ...dm,
                    toLangs: dm.to_langs,
                    groupId: dm.group_id,
                }))
                : res,
        ),
    )

    return {
        docs,
        isLoading: isDocsLoading,
    }
}

export default useDocs
