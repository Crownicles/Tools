/**
 * Every branch of a repository. The game has more branches than one page of the GitHub API:
 * reading only the first one hides master.
 * @param {(response: Response) => void} [onResponse] - called for each page, to follow the rate limit
 */
async function fetchAllBranches(owner = 'Crownicles', repo = 'Crownicles', onResponse) {
    const pageSize = 100;
    const branches = [];
    for (let page = 1; ; page++) {
        const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/branches?per_page=${pageSize}&page=${page}`);
        if (onResponse) onResponse(response);
        if (!response.ok) throw new Error(`Impossible de lister les branches (HTTP ${response.status})`);
        const list = await response.json();
        branches.push(...list);
        if (list.length < pageSize) return branches;
    }
}
