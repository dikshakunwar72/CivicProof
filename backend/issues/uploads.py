"""Photo uploads to Cloudinary.

The browser sends the file to Django; Django checks it and forwards it to
Cloudinary using the secret API key (which must never reach the browser).
The database stores only the resulting URL.
"""
import os

import cloudinary
import cloudinary.uploader
from rest_framework import serializers
from rest_framework.exceptions import APIException

MAX_UPLOAD_MB = 8
# Phones convert HEIC photos to JPEG when uploading through a browser
ALLOWED_TYPES = {'image/jpeg', 'image/png', 'image/webp'}


class UploadUnavailable(APIException):
    status_code = 503
    default_detail = 'Photo uploads are not configured on the server (Cloudinary keys are missing).'


def configure_cloudinary():
    """Read Cloudinary credentials from the environment.

    Accepts either one combined CLOUDINARY_URL, or three separate values:
    CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.
    Returns False if they are missing (or still placeholders).
    """
    url = os.environ.get('CLOUDINARY_URL', '')
    if url.startswith('cloudinary://') and '<' not in url:
        cloudinary.config(cloudinary_url=url, secure=True)
        return True

    name = os.environ.get('CLOUDINARY_CLOUD_NAME', '').strip()
    key = os.environ.get('CLOUDINARY_API_KEY', '').strip()
    secret = os.environ.get('CLOUDINARY_API_SECRET', '').strip()
    if name and key and secret:
        cloudinary.config(cloud_name=name, api_key=key, api_secret=secret, secure=True)
        return True
    return False


def validate_image(file):
    """Reject files that are too big or not images, before spending time uploading them."""
    if file.size > MAX_UPLOAD_MB * 1024 * 1024:
        raise serializers.ValidationError(f'Image is too large (max {MAX_UPLOAD_MB} MB).')
    if file.content_type not in ALLOWED_TYPES:
        raise serializers.ValidationError('Only JPEG, PNG or WebP photos are allowed.')
    return file


def upload_image(file, folder):
    """Upload to Cloudinary and return the https URL of the stored image."""
    if not configure_cloudinary():
        raise UploadUnavailable()
    try:
        result = cloudinary.uploader.upload(
            file,
            folder=f'civicproof/{folder}',
            resource_type='image',
            # Shrink huge phone photos and store everything as JPEG
            transformation=[{'width': 1600, 'height': 1600, 'crop': 'limit'}],
            format='jpg',
        )
    except cloudinary.exceptions.Error as exc:
        raise APIException(f'Image upload failed: {exc}') from exc
    return result['secure_url']
