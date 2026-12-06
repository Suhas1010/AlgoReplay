export const cppExample = `#include <iostream>
using namespace std;

int main() {
    int values[5] = {4, 9, 2, 7, 3};
    int target;
    cin >> target;

    int found = -1;
    for (int i = 0; i < 5; i++) {
        if (values[i] == target) {
            found = i;
            break;
        }
    }

    cout << found << endl;
    return 0;
}`;

