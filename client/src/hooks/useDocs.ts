import {
    useEffect,
    useState,
} from 'react'
import { API_URL } from '../constants'
import { get } from '../utils/http'

type DocumentMetadata = {
    id: string,
    title: string,
    author: string,
    lang: string
}

const useDocs = ({
    fromLang,
    toLang,
}: {
    fromLang?: string
    toLang?: string
} = {}) => {
    const [docs, setDocs] = useState<DocumentMetadata[] | undefined>()
    const [isDocsLoading, setIsDocsLoading] = useState(true)

    useEffect(() => {
        const query = async () => {
            setIsDocsLoading(true);

            const response = await get(
                `${API_URL}/docs`,
                { params: { fromLang, toLang } }
            )

            setDocs(response)
            setIsDocsLoading(false)
        }

        query()
    }, [fromLang, toLang]);

    return {
        docs,
        isLoading: isDocsLoading,
    }
}

export default useDocs
