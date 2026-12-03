#include <algorithm>
#include <functional>
#include <string>
#include <vector>

using namespace std;

class Solution {
public:
    string smallestStringWithSwaps(string s, vector<vector<int>>& pairs) {
        int n = s.size();
        vector<vector<int>> graph(n);
        vector<bool> visited(n, false);

        // Build the graph.
        for (auto& p : pairs) {
            graph[p[0]].push_back(p[1]);
            graph[p[1]].push_back(p[0]);
        }

        vector<int> indices;
        // Find all connected positions.
        function<void(int)> dfs = [&](int node) {
            visited[node] = true;
            indices.push_back(node);
            for (int next : graph[node]) {
                if (!visited[next]) dfs(next);
            }
        };

        for (int start = 0; start < n; start++) {
            if (visited[start]) continue;

            indices.clear();
            dfs(start);

            sort(indices.begin(), indices.end());
            string chars;
            for (int i : indices) chars.push_back(s[i]);
            sort(chars.begin(), chars.end());

            // Put the smallest letters at the earliest positions in this group.
            for (size_t j = 0; j < indices.size(); j++) {
                s[indices[j]] = chars[j];
            }
        }
        return s;
    }
};
