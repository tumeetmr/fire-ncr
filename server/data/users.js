// TODO: fake data — read User, UserGroup and UserGroupMember from the database in B4.
// Shared by /api/lookups and the email alerts so both see the same people.
export const fakeUsers = [
  {
    Id: 5,
    usrFirstName: "Priya",
    usrLastName: "Shah",
    usrEmail: "priya.shah@crossfire.example",
    groups: ["Engineering"],
  },
  {
    Id: 2,
    usrFirstName: "Sam",
    usrLastName: "Lee",
    usrEmail: "sam.lee@crossfire.example",
    groups: ["Quality", "Administrator"],
  },
];

export function usersInGroup(groupName) {
  return fakeUsers.filter((user) => user.groups.includes(groupName));
}
