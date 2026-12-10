import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('service', '0002_initial'),
    ]

    operations = [
        migrations.RenameField(
            model_name='servicereport',
            old_name='service_date',
            new_name='received_at',
        ),
        migrations.AlterField(
            model_name='servicereport',
            name='received_at',
            field=models.DateTimeField(),
        ),
        migrations.RemoveField(
            model_name='servicereport',
            name='attachment',
        ),
        migrations.AddField(
            model_name='servicereport',
            name='sender_email',
            field=models.EmailField(default='', max_length=254),
            preserve_default=False,
        ),
        migrations.CreateModel(
            name='ReportAttachment',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('file', models.FileField(upload_to='reports/%Y/%m/')),
                ('report', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='attachments', to='service.servicereport')),
            ],
        ),
    ]
