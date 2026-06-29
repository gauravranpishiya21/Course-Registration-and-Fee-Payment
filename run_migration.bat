@echo off
echo Running migration...
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root course_registration_system < "c:\course_registration\migrate_counselling_mentor.sql"
if %errorlevel% equ 0 (
    echo Migration completed successfully!
) else (
    echo Migration failed. Check MySQL credentials.
)
pause
