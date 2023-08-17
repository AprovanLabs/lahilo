import { Auth } from 'aws-amplify'
import { API_URL, PUBLIC_API_URL, MODE } from 'src/constants';

const getHeaders = async () => {
    const session = ((await Auth.currentSession().catch(() => undefined)) as any)?.getAccessToken();
    const token = session?.getJwtToken()
    const sub = session?.payload?.sub;

    return {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(
            MODE === 'local' ? {
                'X-User-Id': sub,
            } : {})
    }
}

const getIsLoggedIn = async () => {
    try {
        return (await Auth.currentSession().catch(() => false) as any).then(() => true)
    } catch (enabled) {
        return false
    }
}

const getApiUrl = async () => {
    debugger;
    const isLoggedIn = await getIsLoggedIn();
    return isLoggedIn ? API_URL : PUBLIC_API_URL
}

const parseSearchParams = (params: Record<string, any>) => (
    new URLSearchParams(
        Object.entries((params || {})).reduce((p, [key, value]) => {
            if (value === undefined) return p;
            if (value == null) return p;

            p[key] = `${value}`;
            return p
        }, {} as Record<string, string>)
    )
)


const get = async (url: string, rest: any = {}) => {
    debugger;
    const apiUrl = await getApiUrl();
    const { params, method, ...options } = rest;

    const response = await fetch(`${apiUrl}/${url}?${parseSearchParams(params).toString()}`, {
        headers: await getHeaders(),
        ...options
    })

    return await response.json()
}

const post = async (url: string, body: any, rest: any = {}) => {
    const apiUrl = await getApiUrl();
    const { params, method, ...options } = rest;

    const response = await fetch(`${apiUrl}/${url}?${parseSearchParams(params).toString()}`, {
        headers: await getHeaders(),
        method: "POST",
        body: JSON.stringify(body),
        ...options,
    })

    return await response.json()
}

const put = async (url: string, body: any, rest: any = {}) => {
    const apiUrl = await getApiUrl();
    const { params, method, ...options } = rest;

    const response = await fetch(`${apiUrl}/${url}?${parseSearchParams(params).toString()}`, {
        headers: await getHeaders(),
        method: "PUT",
        body: JSON.stringify(body),
        ...options,
    })

    return await response.json()
}

export { get, post, put };
