import { Auth } from 'aws-amplify'

const get = async (url: string, ...rest: any[]) => {
    const response = await fetch(url, {
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${((await Auth.currentSession()) as any).idToken
                .jwtToken
                }`,
        },
        ...rest
    })

    return await response.json()
}

export { get };
