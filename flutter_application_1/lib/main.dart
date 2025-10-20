
import 'package:flutter/material.dart';
import 'login_screen.dart'; // login page
import 'weather_home.dart'; // weather page

void main() {
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'Weather App',
      home: LoginScreen(), // ✅ Login screen first
    );
  }
}