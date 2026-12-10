from django.contrib.auth import authenticate, get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.contrib.auth.password_validation import validate_password as check_password_strength
from rest_framework import serializers

User = get_user_model()


def normalize_email(value):
    return value.strip().lower()


class UserSerializer(serializers.ModelSerializer):
    """Read-only account representation. Never includes credentials."""

    class Meta:
        model = User
        fields = ["id", "email", "is_staff", "is_active"]
        read_only_fields = fields


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        # Look up by email so admin accounts created with a different
        # username (e.g. via createsuperuser) can still log in by email.
        account = User.objects.filter(
            email__iexact=normalize_email(attrs["email"])
        ).first()

        user = None
        if account is not None:
            # authenticate() rejects inactive accounts.
            user = authenticate(
                request=self.context.get("request"),
                username=account.username,
                password=attrs["password"],
            )

        if user is None:
            raise serializers.ValidationError(
                "Unable to log in with the provided credentials."
            )

        attrs["user"] = user
        return attrs


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(
        write_only=True, trim_whitespace=False
    )
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_current_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate_new_password(self, value):
        check_password_strength(value, user=self.context["request"].user)
        return value

    def save(self):
        user = self.context["request"].user
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password"])
        return user


class TechnicianEmailMixin:
    def validate_email(self, value):
        value = normalize_email(value)
        existing = User.objects.filter(email__iexact=value)
        if self.instance is not None:
            existing = existing.exclude(pk=self.instance.pk)
        if existing.exists():
            raise serializers.ValidationError(
                "A user with this email already exists."
            )
        return value

    def to_representation(self, instance):
        return UserSerializer(instance).data


class TechnicianCreateSerializer(TechnicianEmailMixin, serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    class Meta:
        model = User
        fields = ["email", "password"]

    def validate(self, attrs):
        candidate = User(username=attrs["email"], email=attrs["email"])
        try:
            check_password_strength(attrs["password"], user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})
        return attrs

    def create(self, validated_data):
        # Role and status are set by the server, never by the request.
        return User.objects.create_user(
            username=validated_data["email"],
            email=validated_data["email"],
            password=validated_data["password"],
            is_staff=False,
            is_superuser=False,
            is_active=True,
        )


class TechnicianUpdateSerializer(TechnicianEmailMixin, serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True, required=False, trim_whitespace=False
    )

    class Meta:
        model = User
        fields = ["email", "is_active", "password"]

    def validate_password(self, value):
        check_password_strength(value, user=self.instance)
        return value

    def update(self, instance, validated_data):
        if "email" in validated_data:
            instance.email = validated_data["email"]
            instance.username = validated_data["email"]
        if "is_active" in validated_data:
            instance.is_active = validated_data["is_active"]
        if "password" in validated_data:
            instance.set_password(validated_data["password"])
        instance.save()
        return instance
