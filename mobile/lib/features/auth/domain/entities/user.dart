class User {
  final String id;
  final String fullName;
  final String email;
  final String employeeNumber;
  final List<String> roles;

  User({
    required this.id,
    required this.fullName,
    required this.email,
    required this.employeeNumber,
    required this.roles,
  });

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: json['id'],
      fullName: json['fullName'],
      email: json['email'],
      employeeNumber: json['employeeNumber'],
      roles: List<String>.from(json['roles']),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'fullName': fullName,
      'email': email,
      'employeeNumber': employeeNumber,
      'roles': roles,
    };
  }
}
