<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        // Tamu boleh mengirim formulir login; identitasnya belum diketahui.
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        // Pesan ini ditampilkan di dekat kolom formulir saat input belum sesuai.
        return [
            'email.required' => 'Isi alamat email terlebih dahulu.',
            'email.email' => 'Format email belum sesuai. Contoh: nama@contoh.com.',
            'password.required' => 'Isi kata sandi terlebih dahulu.',
            'password.string' => 'Kata sandi harus berupa teks.',
        ];
    }
}
