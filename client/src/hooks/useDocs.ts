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
    group,
    groupId,
}: {
    fromLang?: string
    toLang?: string
    group?: "public" | "users" | "orgs",
    groupId?: string
} = {}) => {
    const { data: docs, isLoading: isDocsLoading } = useQuery<
        DocumentMetadata[]
    >(['docs', fromLang, toLang, group, groupId], () =>
        get(`docs`, {
            params: {
                fromLang,
                toLang,
                ...(
                    group ? { group } : {}
                ),
                ...(
                    groupId ? { groupId } : {}
                )
            },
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
