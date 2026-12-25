// Attendance policies published by teaching centers at Penn, Notre Dame and Michigan State, shortened to the rule itself.
// The expected answers were written down from reading them, before the reader was run on them.
// [where, text, free absences, points per extra one (or a list of fair answers), must say "ask first"]
export const POLICIES = [
  ["Penn PSCI", "Attendance is required for all healthy individuals. In order to provide flexibility to students who cannot attend class, everyone has two “free” class absences whereby the participation grade does not factor in their final grade.", 2, null],
  ["Penn CIS", "Consequently, you are expected to attend all the lectures in person. Recitation attendance is mandatory.", null, null, true],
  ["Penn HIST", "So: every student has THREE FREE PASSES. All you have to do is write me before class and say that you were not able to get to the reading, and I won’t call on you.", null, null],
  ["Penn RELS", "Attendance at all sessions is important. You may miss up to two sessions for any reason—illness, religious observance, sporting events—with no penalty. Beyond these two, each absence will lower your grade by three points unless we've come to an agreement in advance.", 2, 3],
  ["Notre Dame", "You are allowed a maximum of THREE (3) UNEXCUSED ABSENCES. With a 4th unexcused absence, your final grade will drop 5% and a notification of excessive absence will be sent to you and your Dean. For each unexcused absence beyond the 4th your final grade will drop 10%.", 3, [5, 10]],
  ["MSU no grade", "I understand that absences may occur and no excuse notes are needed. If there’s a regular pattern of absence, we will have a conversation about ways we can better support your learning.", null, null],
  ["MSU participation", "Attendance is recorded for each class session and contributes to the participation component of the final grade. Students may miss 3 class periods without question, and additional absences must be documented. Unexcused absences beyond 3 missed class periods will result in no participation points for that day’s class.", 3, null],
  ["MSU 90%", "Students must attend at least 90% of class sessions. For students that go below 90% of missed class sessions, there will be a 1% drop to the final grade for each class period below the 90%.", 3, 1],
];
// A second set, from Carnegie Mellon and Colorado, that the reader was scored on once before any changes.
export const SECOND = [
  ["CMU political science", "Your attendance is crucial to your and your peers’ learning. However, I understand that sometimes life happens, so over the course of the semester you can miss 4 class sessions without penalty. If you have to miss more than 4 classes during the semester, please email me as soon as possible.", 4, null],
  ["CMU business", "You will be rewarded with a perfect score as long as you frequently come to class. Although it is not required, most students send their professor a brief e-mail to explain their absence in advance. Students who repeatedly arrive late to the lecture or recitation will be eligible for 80% of the participation grade.", null, null],
  ["CMU history", "Everyone is permitted two absences without the deduction of points. If you do not use this absence, then the extra points you earn will be added to your lowest homework score.", 2, null],
  ["Colorado expected", "Your learning depends on participation in class activities. Attendance is expected unless you are ill or have a valid reason. Contact me in advance if you’ll be absent.", null, null, true],
  ["Colorado three", "You may miss up to three sessions without penalty. Beyond this, each absence will lower your grade by 3 points unless we’ve made prior arrangements.", 3, 3],
  ["Colorado flexible", "This course is discussion-based. Regular attendance is crucial, but flexibility is built in. Please reach out if challenges arise.", null, null, true],
];
