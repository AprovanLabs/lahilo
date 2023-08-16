import {
    useEffect,
    useCallback,
    useState,
    useMemo,
} from 'react'
import { Auth, Hub } from 'aws-amplify'

export type User = {
    sub?: string,
    iss?: string,
    version?: string,
    clientId?: string,
    originJti?: string,
    tokenUse?: string,
    scope?: string,
    authTime?: string,
    exp?: string,
    iat?: string,
    jti?: string,
    username: string,
    orgId?: string,
    accountType: 'ADMIN' | 'USER',
}

type Payload = {
    ['custom:account_type']: 'ADMIN' | 'USER',
    token: string,
    ['family_name']: string,
    sub: string,
    iss: string,
    version: string,
    ['client_id']: string,
    ['origin_jti']: string,
    ['token_use']: string,
    scope: string,
    ['auth_time']: string,
    exp: string,
    iat: string,
    jti: string,
    username: string,
}

const useAuth = () => {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<never | string>();
    const [user, setUser] = useState<never | User>();
    const [token, setToken] = useState<never | string>();

    const isAdmin = useMemo(
        () => user?.accountType === 'ADMIN',
        [user?.accountType],
    );

    const login = useCallback(() => {
        setIsLoading(true);
        setError(undefined);

        (async () => {
            await Auth.federatedSignIn();
        })();
    }, []);

    const logout = useCallback(() => {
        setIsLoading(true);
        setError(undefined);

        (async () => {
            await Auth.signOut({ global: true })
            logout();
        })();
    }, []);

    const loginFailure = useCallback((error: string) => {
        setError(error);
        setIsLoading(false);
    }, []);

    const loginSuccess = useCallback((payload: Payload) => {
        const accountType = payload['custom:account_type'] || 'USER';

        const token = payload['token'];

        // Re-map family name to company
        const orgId = payload['family_name'];

        // Basic params
        const sub = payload['sub'];
        const iss = payload['iss'];
        const version = payload['version'];
        const clientId = payload['client_id'];
        const originJti = payload['origin_jti'];
        const tokenUse = payload['token_use'];
        const scope = payload['scope'];
        const authTime = payload['auth_time'];
        const exp = payload['exp'];
        const iat = payload['iat'];
        const jti = payload['jti'];
        const username = payload['username'];

        setIsLoading(false);
        setToken(token);
        setUser({
            sub,
            iss,
            version,
            clientId,
            originJti,
            tokenUse,
            scope,
            authTime,
            exp,
            iat,
            jti,
            username,
            orgId,
            accountType,
        });
    }, []);

    useEffect(() => {
        // From https://docs.amplify.aws/lib/auth/social/q/platform/js/#setup-frontend
        Hub.listen(
            'auth',
            async ({ payload: { event, data } }) => {
                try {
                    switch (event) {
                        case 'cognitoHostedUI':
                            const token =
                                data.signInUserSession.accessToken.getJwtToken()
                            const payload =
                                data.signInUserSession.accessToken.payload

                            loginSuccess({ token, ...payload })
                            break
                        case 'tokenRefresh':
                        case 'signOut':
                        case 'oAuthSignOut':
                            break
                        case 'signIn_failure':
                        case 'cognitoHostedUI_failure':
                            loginFailure(event)
                            throw Error('Failed to sign in')
                        case 'tokenRefresh_failure':
                            loginFailure(event)
                            throw Error('Failed to refresh')
                        default:
                            break
                    }
                } catch (error) {
                    console.error(data)
                }
            },
        )

        const checkSession = async () => {
            try {
                const userInfo =
                    await Auth.currentAuthenticatedUser()

                if (!userInfo) {
                    // login()
                    return
                }

                const token =
                    userInfo.signInUserSession.accessToken.getJwtToken()
                const payload =
                    userInfo.signInUserSession.accessToken.payload

                if (!token || !payload || !payload['username'])
                    return

                loginSuccess({ token, ...payload });
            } catch (error) {
                console.log(error)
                // login()
            }
        }
        checkSession();

    }, [login, loginFailure, loginSuccess])

    // Get existing user
    useEffect(() => {
        ; (async () => {
            if (token) return

            const session = (
                await Auth.currentSession()
            )?.getAccessToken()
            const sessionToken = session.getJwtToken()

            if (sessionToken) {
                const payload = session.payload;
                loginSuccess({ token: sessionToken, ...payload } as Payload)
                return
            }

            // login()
        })().catch(() => { })
    }, [token, loginSuccess, login])

    const isLoggedIn = useMemo(
        () => !isLoading && !!user,
        [user, isLoading],
    )

    return {
        isLoggedIn,
        isLoading,
        user,
        error,
        isAdmin,
        token,
        login,
        logout,
        isValid: async () =>
            (await Auth.currentSession())?.isValid?.(),
    }
}

export default useAuth;
