import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

const useCursor = (key: string) => {
  const cursorsMap = useMemo(
    () => new Map<string, [string[], number]>(),
    [],
  )

  const [cursor, setCursor] = useState<string | undefined>()
  const [nextCursor, setNextCursor] =
    useState<typeof cursor>()
  const [prevCursor, setPrevCursor] =
    useState<typeof cursor>()

  const handleAddToIndex = useCallback(
    (delta: number) => {
      if (!cursorsMap.has(key)) {
        return
      }

      const [cursors, index] = cursorsMap.get(key)!

      const newIndex = Math.min(
        Math.max(index + delta, 0),
        cursors?.length - 1,
      )
      cursorsMap.set(key, [cursors, newIndex])

      setCursor(cursors?.[newIndex])
      setNextCursor(cursors?.[newIndex + 1])
      setPrevCursor(cursors?.[newIndex - 1])
    },
    [key, cursorsMap],
  )

  useEffect(() => {
    if (!cursorsMap.has(key)) {
      cursorsMap.set(key, [[], 0])
    }

    const [cursors, index] = cursorsMap.get(key)!

    setCursor(cursors?.[index])
    setNextCursor(cursors?.[index + 1])
    setPrevCursor(cursors?.[index - 1])
  }, [key, cursorsMap])

  const add = useCallback(
    (newCursor: string | undefined) => {
      if (!cursorsMap.has(key)) {
        return
      }

      const [cursors] = cursorsMap.get(key)!

      if (!newCursor) {
        setNextCursor(undefined)
        return
      }

      cursors.push(newCursor)
      setNextCursor(newCursor)
    },
    [cursorsMap, key],
  )

  return {
    cursor,
    isNext: !!nextCursor,
    isPrev: !!prevCursor,
    next: () => handleAddToIndex(1),
    prev: () => handleAddToIndex(-1),
    add,
  }
}

export default useCursor
