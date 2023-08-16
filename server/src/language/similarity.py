from difflib import context_diff
import re


def context_diff_similarity(actual, target):
    comparisons = ""
    is_in_chunk = False

    for item in context_diff(
        actual.split(),
        target.split(),
        fromfile="original",
        tofile="target",
    ):
        if "---" in item and "--- target" not in item:
            is_in_chunk = True
            continue
        if "***" in item:
            is_in_chunk = False
            continue

        if not is_in_chunk:
            continue

        if comparisons == "":
            comparisons = item
        else:
            comparisons += item.strip("-")

    num_missing = len(re.findall(r"[!\+]", comparisons))
    num_tokens = len(target.split())

    # No misses
    if num_tokens == 0:
        return 1.0

    return (num_tokens - num_missing) / num_tokens


def _match_best(similarity_map):
    """Find top score for each item-to-item mapping"""
    return {k: max(v.items(), key=lambda e: e[1])[0] for k, v in similarity_map.items()}


def _match_lines(matches):
    """Find matching lines"""
    match_line = dict()
    for id1, id2 in matches.items():
        prior_sequence = match_line.get(int(id1) - 1)

        if prior_sequence is None or (prior_sequence[-1][1]) + 1 != int(id2):
            match_line[int(id1)] = [[int(id1), int(id2)]]
            continue

        match_line[int(id1)] = [*prior_sequence, [int(id1), int(id2)]]
        del match_line[int(id1) - 1]

    return sorted(
        match_line.values(),
        key=len,
        reverse=True,
    )


def _get_right_bound(output_mapping, index):
    for index1, index2 in sorted(output_mapping.items(), key=lambda e: e[0]):
        if index < index1:
            return index2


def _get_left_bound(output_mapping, index):
    for index1, index2 in sorted(
        output_mapping.items(), key=lambda e: e[0], reverse=True
    ):
        if index > index1:
            return index2


def map_consecutive_similarity(similarity_map):
    best_matches = _match_best(similarity_map)
    line_matches = _match_lines(best_matches)

    def similarity_sorter_key(lm):
        if len(lm) > 1:
            return len(lm)

        return similarity_map[str(lm[0][0])][str(lm[0][1])]

    line_matches = sorted(line_matches, key=similarity_sorter_key, reverse=True)

    # Find best matches, favoring consecutive, longer stretches of matches
    output_mapping = dict()
    mapped_items = set()

    for matching_line in line_matches:
        for id1, id2 in matching_line:
            id1 = int(id1)
            id2 = int(id2)

            right_bound = _get_right_bound(output_mapping, id1)
            left_bound = _get_left_bound(output_mapping, id1)

            if id1 == 35:
                print(f"id1={id1} id2={id2} {output_mapping}")
                print("left_bound", left_bound)
                print("right_bound", right_bound)

            if id2 not in mapped_items:
                if not (
                    (left_bound is not None and id2 <= left_bound)
                    or (right_bound is not None and id2 >= right_bound)
                ):
                    output_mapping[id1] = id2
                    mapped_items.add(id2)
                    continue

            # Match by next-best score
            for id2, _ in sorted(
                similarity_map[str(id1)].items(),
                key=lambda e: e[1],
                reverse=True,
            ):
                id2 = int(id2)

                if left_bound is not None and id2 <= left_bound:
                    continue
                if right_bound is not None and id2 >= right_bound:
                    continue

                if id2 not in mapped_items:
                    output_mapping[id1] = id2
                    mapped_items.add(id2)
                    break

    return {
        str(k): str(v)
        for k, v in sorted(
            output_mapping.items(),
            key=lambda e: int(e[0]),
        )
    }
