import { useQuery } from '@tanstack/react-query'
import { get } from 'src/utils/http'
import { Org } from './useOrg'

const useOrgs = (): {
  orgs?: Org[]
  isLoading: boolean
} => {
  const { data: orgs, isLoading } = useQuery<Org[]>(
    ['users/orgs'],
    () => get(`users/orgs`),
  )

  return {
    orgs,
    isLoading,
  }
}

export default useOrgs
